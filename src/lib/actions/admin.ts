"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verifyAdmin } from "@/lib/auth/admin";
import { fetchGitHubCommitSha, fetchGitHubRepoInfo } from "@/lib/github/client";
import { convertLatexToHtml } from "@/lib/latex/converter";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cleanLatexPlainText } from "@/lib/utils/format";
import { categorySchema, postSchema, repositorySchema, settingsSchema, tagSchema } from "@/lib/utils/validation";
import type { CommentStatus, PostStatus } from "@/types/database";

export interface ActionResult<T = undefined> { ok: boolean; error?: string; data?: T; }

export async function loginAdminAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = String(formData.get("next") ?? "/admin");
  if (!email || !password) return { ok: false, error: "Email and password are required." };
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Supabase is not configured. Check your environment variables." };
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { ok: false, error: error?.message ?? "Invalid email or password." };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
  if (!profile || profile.role !== "admin") { await supabase.auth.signOut(); return { ok: false, error: "This account does not have administrator permissions." }; }
  redirect(nextPath.startsWith("/admin") && !nextPath.startsWith("//") ? nextPath : "/admin");
}

export async function logoutAdminAction(): Promise<void> {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function savePostAction(postId: string | null, payload: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const parsed = postSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid post data." };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Supabase admin client unavailable." };
  const data = parsed.data;
  const converted = convertLatexToHtml(data.content, { strictMath: false });
  const row = {
    title: cleanLatexPlainText(data.title) || data.title,
    slug: data.slug,
    excerpt: cleanLatexPlainText(data.excerpt) || converted.excerpt || "",
    category_id: data.category_id || null, content: data.content, content_html: converted.html,
    toc_json: converted.toc, diagnostics_json: converted.diagnostics,
    reading_time_minutes: converted.readingTimeMinutes, cover_image_path: data.cover_image_path || null,
    status: data.status as PostStatus, published_at: data.status === "published" ? new Date().toISOString() : null,
  };
  let savedId = postId;
  if (postId) {
    const { data: existing } = await supabase.from("posts").select("published_at").eq("id", postId).single();
    const { error } = await supabase.from("posts").update({ ...row, published_at: data.status === "published" ? existing?.published_at ?? row.published_at : existing?.published_at ?? null }).eq("id", postId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data: inserted, error } = await supabase.from("posts").insert(row).select("id").single();
    if (error || !inserted) return { ok: false, error: error?.message ?? "Failed to create article." };
    savedId = inserted.id;
  }
  await supabase.from("post_tags").delete().eq("post_id", savedId!);
  if (data.tag_ids.length > 0) await supabase.from("post_tags").insert(data.tag_ids.map((tag_id) => ({ post_id: savedId!, tag_id })));
  if (data.is_featured) await supabase.rpc("set_featured_post", { p_post_id: savedId! });
  else if (postId) await supabase.from("posts").update({ is_featured: false }).eq("id", savedId!);
  revalidatePath("/"); revalidatePath("/blogs"); revalidatePath(`/blogs/${data.slug}`); revalidatePath("/categories"); revalidatePath("/admin"); revalidatePath("/admin/posts"); revalidatePath(`/admin/posts/${savedId}`);
  return { ok: true, data: { id: savedId!, slug: data.slug } };
}

export async function updatePostStatusAction(postId: string, status: PostStatus): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { data: existing } = await supabase.from("posts").select("published_at, slug").eq("id", postId).single();
  const { error } = await supabase.from("posts").update({ status, published_at: status === "published" ? existing?.published_at ?? new Date().toISOString() : existing?.published_at ?? null }).eq("id", postId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/"); revalidatePath("/blogs"); if (existing?.slug) revalidatePath(`/blogs/${existing.slug}`); revalidatePath("/admin"); revalidatePath("/admin/posts");
  return { ok: true };
}

export async function setFeaturedPostAction(postId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.rpc("set_featured_post", { p_post_id: postId });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/"); revalidatePath("/admin/posts");
  return { ok: true };
}

export async function deletePostAction(postId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/"); revalidatePath("/blogs"); revalidatePath("/admin"); revalidatePath("/admin/posts");
  return { ok: true };
}

export async function saveCategoryAction(categoryId: string | null, payload: unknown): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const parsed = categorySchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category." };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const res = categoryId ? await supabase.from("categories").update(parsed.data).eq("id", categoryId) : await supabase.from("categories").insert(parsed.data);
  if (res.error) return { ok: false, error: res.error.message };
  revalidatePath("/"); revalidatePath("/categories"); revalidatePath("/blogs"); revalidatePath("/admin/categories");
  return { ok: true };
}

export async function deleteCategoryAction(categoryId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("categories").delete().eq("id", categoryId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/categories"); revalidatePath("/admin/categories");
  return { ok: true };
}

export async function createTagAction(payload: unknown): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const parsed = tagSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid tag." };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("tags").insert(parsed.data);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/categories"); revalidatePath("/admin/posts");
  return { ok: true };
}

export async function deleteTagAction(tagId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("tags").delete().eq("id", tagId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/categories"); revalidatePath("/admin/posts");
  return { ok: true };
}

export async function moderateCommentAction(commentId: string, status: CommentStatus): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("comments").update({ status }).eq("id", commentId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/comments"); revalidatePath("/admin"); revalidatePath("/blogs");
  return { ok: true };
}

export async function deleteCommentAction(commentId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("comments").delete().eq("id", commentId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/comments"); revalidatePath("/admin");
  return { ok: true };
}

export async function registerRepositoryAction(payload: unknown): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const parsed = repositorySchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid repository details." };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const input = parsed.data;
  let githubRepoId = input.github_repository_id;
  let defaultBranch = input.default_branch;
  if (!githubRepoId) {
    try {
      const info = await fetchGitHubRepoInfo(input.owner, input.repository_name);
      githubRepoId = info.id;
      defaultBranch = input.default_branch || info.default_branch;
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Could not verify repository via GitHub API." };
    }
  }
  const { data: repo, error } = await supabase.from("source_repositories").insert({
    owner: input.owner, repository_name: input.repository_name, github_repository_id: githubRepoId,
    default_branch: defaultBranch, main_tex_file: input.main_tex_file, post_id: input.post_id || null, enabled: input.enabled,
  }).select("id").single();
  if (error || !repo) return { ok: false, error: error?.message ?? "Failed to register repository." };
  if (input.post_id) await supabase.from("posts").update({ source_repository_id: repo.id }).eq("id", input.post_id);
  revalidatePath("/admin/integrations"); revalidatePath("/admin/posts");
  return { ok: true };
}

export async function toggleRepositoryAction(repoId: string, enabled: boolean): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("source_repositories").update({ enabled }).eq("id", repoId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/integrations");
  return { ok: true };
}

export async function deleteRepositoryAction(repoId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  await supabase.from("posts").update({ source_repository_id: null }).eq("source_repository_id", repoId);
  const { error } = await supabase.from("source_repositories").delete().eq("id", repoId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/integrations");
  return { ok: true };
}

export async function triggerRepositorySyncAction(repoId: string): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { data: repo } = await supabase.from("source_repositories").select("*").eq("id", repoId).single();
  if (!repo) return { ok: false, error: "Repository not found." };
  try {
    const commitSha = await fetchGitHubCommitSha(repo.owner, repo.repository_name, repo.default_branch);
    const { error } = await supabase.from("publishing_jobs").insert({ repository_id: repo.id, commit_sha: commitSha, status: "queued", trigger_source: "manual" });
    if (error) {
      if (error.code === "23505") return { ok: true, error: "A publishing job for the latest commit already exists." };
      return { ok: false, error: error.message };
    }
    const triggerUrl = process.env.WORKER_TRIGGER_URL;
    const sharedSecret = process.env.WORKER_SHARED_SECRET;
    if (triggerUrl && sharedSecret) {
      void fetch(triggerUrl, { method: "POST", headers: { Authorization: `Bearer ${sharedSecret}`, "Content-Type": "application/json" }, body: JSON.stringify({ repository_id: repo.id }) }).catch(() => {});
    }
    revalidatePath("/admin/integrations"); revalidatePath("/admin/publishing");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to trigger sync." };
  }
}

export async function saveSiteSettingsAction(payload: unknown): Promise<ActionResult> {
  const admin = await verifyAdmin();
  if (!admin) return { ok: false, error: "Unauthorized" };
  const parsed = settingsSchema.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "Not configured" };
  const { error } = await supabase.from("site_settings").upsert({ id: 1, ...parsed.data });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/"); revalidatePath("/about"); revalidatePath("/admin/settings");
  return { ok: true };
}
