import yaml from "js-yaml";
import fs from "fs/promises";
import path from "path";
import os from "os";
import type { JobLogEntry, LatexDiagnostic } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchGitHubBlob, fetchGitHubTree } from "@/lib/github/client";
import { convertLatexToHtml } from "@/lib/latex/converter";
import { slugify } from "@/lib/utils/format";
import { compileLatexToPdf } from "../compiler/tex";
import { scanTexSecurity, validateProjectFiles } from "../validator/project";

interface ArticleConfigYaml { title?: string; slug?: string; excerpt?: string; category?: string; tags?: string[]; main_file?: string; }
const MIME_BY_EXT: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".gif": "image/gif" };
const logEntry = (step: string, level: JobLogEntry["level"], message: string): JobLogEntry => ({ timestamp: new Date().toISOString(), step, level, message });

export async function processQueuedJob(jobId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = createAdminClient();
  if (!supabase) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required.");
  const logs: JobLogEntry[] = [];
  const workDir = path.join(process.env.WORKER_TMP_DIR ? path.resolve(process.env.WORKER_TMP_DIR) : path.join(os.tmpdir(), "mahir-blog-worker"), `job-${jobId}`);
  const { data: job, error: jobErr } = await supabase.from("publishing_jobs").select(`*, repository:source_repositories(*)`).eq("id", jobId).single();
  if (jobErr || !job || !job.repository) return { ok: false, error: jobErr?.message ?? "Job not found." };
  const repo = job.repository as { id: string; post_id: string | null; owner: string; repository_name: string; main_tex_file: string; enabled: boolean; };
  if (!repo.enabled) {
    await supabase.from("publishing_jobs").update({ status: "skipped", completed_at: new Date().toISOString(), error_message: "Repository disabled." }).eq("id", jobId);
    return { ok: true };
  }
  await supabase.from("publishing_jobs").update({ status: "processing", started_at: new Date().toISOString(), error_message: null }).eq("id", jobId);
  const failJob = async (message: string, diagnostics: LatexDiagnostic[] = []) => {
    logs.push(logEntry("fail", "error", message));
    await supabase.from("publishing_jobs").update({ status: "failed", completed_at: new Date().toISOString(), error_message: message.slice(0, 1500), logs_json: logs, diagnostics_json: diagnostics, retry_count: (job.retry_count ?? 0) + 1 }).eq("id", jobId);
    return { ok: false, error: message };
  };
  try {
    await fs.mkdir(workDir, { recursive: true });
    const tree = await fetchGitHubTree(repo.owner, repo.repository_name, job.commit_sha);
    const blobs = tree.filter((t) => t.type === "blob");
    let mainTexFile = repo.main_tex_file || "main.tex";
    const configBlob = blobs.find((b) => b.path === "blog.yaml" || b.path === "blog.yml");
    let articleConfig: ArticleConfigYaml = {};
    if (configBlob) {
      const parsed = yaml.load((await fetchGitHubBlob(repo.owner, repo.repository_name, configBlob.path, job.commit_sha)).toString("utf8"));
      if (parsed && typeof parsed === "object") { articleConfig = parsed as ArticleConfigYaml; if (articleConfig.main_file?.trim()) mainTexFile = articleConfig.main_file.trim(); }
    }
    const validation = validateProjectFiles(blobs, mainTexFile, Number(process.env.WORKER_MAX_REPO_BYTES || 26_214_400));
    if (!validation.valid) return await failJob(validation.diagnostics.filter((d) => d.level === "error").map((d) => d.message).join(" | "), validation.diagnostics);
    const textFiles = new Map<string, string>();
    const imageBuffers = new Map<string, Buffer>();
    const securityDiagnostics: LatexDiagnostic[] = [...validation.diagnostics];
    for (const file of validation.files) {
      const buf = await fetchGitHubBlob(repo.owner, repo.repository_name, file.path, job.commit_sha);
      const targetPath = path.join(workDir, file.path);
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, buf);
      if (file.isImage) imageBuffers.set(file.path, buf);
      else if (file.isTex || /\.(bib|sty|cls)$/.test(file.path)) {
        const text = buf.toString("utf8");
        textFiles.set(file.path, text);
        if (file.isTex || /\.(sty|cls)$/.test(file.path)) securityDiagnostics.push(...scanTexSecurity(file.path, text));
      }
    }
    if (securityDiagnostics.some((d) => d.level === "error")) return await failJob("Repository failed LaTeX security scan.", securityDiagnostics);
    const assetBucket = process.env.WORKER_STORAGE_BUCKET_ASSETS || "post-assets";
    const pdfBucket = process.env.WORKER_STORAGE_BUCKET_PDF || "post-pdfs";
    const assetUrls = new Map<string, string>();
    for (const [imgPath, buf] of imageBuffers.entries()) {
      const storagePath = `${repo.owner}/${repo.repository_name}/${job.commit_sha.slice(0, 12)}/${imgPath}`;
      const { error: upErr } = await supabase.storage.from(assetBucket).upload(storagePath, buf, { contentType: MIME_BY_EXT[path.posix.extname(imgPath).toLowerCase()] ?? "application/octet-stream", upsert: true });
      if (!upErr) assetUrls.set(imgPath, supabase.storage.from(assetBucket).getPublicUrl(storagePath).data.publicUrl);
    }
    const mainSource = textFiles.get(mainTexFile) ?? "";
    const converted = convertLatexToHtml(mainSource, { strictMath: true, files: textFiles, assetUrls, baseDir: mainTexFile.includes("/") ? mainTexFile.slice(0, mainTexFile.lastIndexOf("/")) : "" });
    const allDiagnostics = [...securityDiagnostics, ...converted.diagnostics];
    if (converted.hasFatalErrors || !converted.html.trim()) return await failJob(converted.diagnostics.filter((d) => d.level === "error").map((d) => d.message).join(" | ") || "Empty HTML output.", allDiagnostics);
    const compileResult = await compileLatexToPdf({ workDir, mainTexFile });
    if (!compileResult.success || !compileResult.pdfPath) return await failJob(`PDF compilation failed: ${compileResult.errorSummary}`, [...allDiagnostics, { level: "error", code: "PDF_COMPILE_ERROR", message: compileResult.errorSummary ?? "Failed" }]);
    const pdfStoragePath = `${repo.owner}/${repo.repository_name}/${job.commit_sha.slice(0, 12)}.pdf`;
    const { error: pdfUpErr } = await supabase.storage.from(pdfBucket).upload(pdfStoragePath, await fs.readFile(compileResult.pdfPath), { contentType: "application/pdf", upsert: true });
    if (pdfUpErr) return await failJob(`PDF upload failed: ${pdfUpErr.message}`, allDiagnostics);
    let postId = repo.post_id;
    const { data: settings } = await supabase.from("site_settings").select("auto_publish_enabled").eq("id", 1).single();
    if (!postId) {
      let categoryId: string | null = null;
      if (articleConfig.category) {
        const { data: cat } = await supabase.from("categories").select("id").or(`slug.eq.${slugify(articleConfig.category)},name.ilike.${articleConfig.category}`).limit(1).maybeSingle();
        categoryId = cat?.id ?? null;
      }
      const { data: newPost, error: createErr } = await supabase.from("posts").insert({ title: articleConfig.title || converted.title || repo.repository_name, slug: slugify(articleConfig.slug || repo.repository_name), excerpt: articleConfig.excerpt || converted.excerpt || "", category_id: categoryId, content: mainSource, content_html: converted.html, source_repository_id: repo.id, status: "draft" }).select("id").single();
      if (createErr || !newPost) return await failJob(`Failed to create post: ${createErr?.message}`, allDiagnostics);
      postId = newPost.id;
      await supabase.from("source_repositories").update({ post_id: postId }).eq("id", repo.id);
    }
    const { error: rpcErr } = await supabase.rpc("publish_post_version", {
      p_job_id: job.id, p_repository_id: repo.id, p_post_id: postId, p_commit_sha: job.commit_sha,
      p_content: mainSource, p_content_html: converted.html, p_toc_json: converted.toc, p_diagnostics_json: allDiagnostics,
      p_reading_time_minutes: converted.readingTimeMinutes, p_pdf_storage_path: pdfStoragePath,
      p_title: articleConfig.title ?? converted.title ?? null, p_excerpt: articleConfig.excerpt ?? converted.excerpt ?? null,
      p_auto_publish: settings?.auto_publish_enabled ?? true, p_logs_json: logs,
    });
    if (rpcErr) return await failJob(`Atomic publish RPC failed: ${rpcErr.message}`, allDiagnostics);
    return { ok: true };
  } catch (err) {
    return await failJob(err instanceof Error ? err.message : String(err));
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
