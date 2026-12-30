import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { verifyAdmin } from "@/lib/auth/admin";
import { fetchGitHubCommitSha } from "@/lib/github/client";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: "Server not configured" }, { status: 503 });
  const { data: repo } = await supabase.from("source_repositories").select("*").eq("post_id", id).maybeSingle();
  if (!repo) return NextResponse.json({ error: "No GitHub repository is linked to this article." }, { status: 404 });
  try {
    const commitSha = await fetchGitHubCommitSha(repo.owner, repo.repository_name, repo.default_branch);
    const { data: job, error } = await supabase.from("publishing_jobs").insert({ repository_id: repo.id, commit_sha: commitSha, status: "queued", trigger_source: "manual" }).select("id, commit_sha").single();
    if (error) {
      if (error.code === "23505") return NextResponse.json({ ok: true, duplicate: true, commit_sha: commitSha });
      throw error;
    }
    const triggerUrl = process.env.WORKER_TRIGGER_URL;
    const sharedSecret = process.env.WORKER_SHARED_SECRET;
    if (triggerUrl && sharedSecret) void fetch(triggerUrl, { method: "POST", headers: { Authorization: `Bearer ${sharedSecret}`, "Content-Type": "application/json" }, body: JSON.stringify({ job_id: job.id }) }).catch(() => {});
    revalidatePath("/admin/publishing"); revalidatePath(`/admin/posts/${id}`);
    return NextResponse.json({ ok: true, job_id: job.id, commit_sha: commitSha }, { status: 202 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Sync trigger failed" }, { status: 500 });
  }
}
