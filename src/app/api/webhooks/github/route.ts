import { NextResponse, type NextRequest } from "next/server";
import { verifyGitHubWebhookSignature } from "@/lib/github/client";
import { createAdminClient } from "@/lib/supabase/admin";

interface GitHubPushPayload {
  ref?: string; after?: string; deleted?: boolean;
  repository?: { id: number; name: string; full_name: string; default_branch?: string; };
}

export async function POST(request: NextRequest) {
  const rawBody = Buffer.from(await request.arrayBuffer());
  const signature = request.headers.get("x-hub-signature-256");
  const event = request.headers.get("x-github-event");
  if (!verifyGitHubWebhookSignature(rawBody, signature, process.env.GITHUB_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Invalid or missing webhook signature" }, { status: 401 });
  }
  if (event === "ping") return NextResponse.json({ ok: true, message: "pong" });
  if (event !== "push") return NextResponse.json({ ok: true, ignored: true, event });
  let payload: GitHubPushPayload;
  try { payload = JSON.parse(rawBody.toString("utf8")) as GitHubPushPayload; } catch { return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 }); }
  if (payload.deleted || !payload.after || /^0+$/.test(payload.after)) return NextResponse.json({ ok: true, ignored: true, reason: "branch_deleted" });
  const githubRepoId = payload.repository?.id;
  if (!githubRepoId) return NextResponse.json({ error: "Missing repository ID" }, { status: 400 });
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: "Server storage not configured" }, { status: 503 });
  const { data: repo } = await supabase.from("source_repositories").select("id, default_branch, enabled").eq("github_repository_id", githubRepoId).maybeSingle();
  if (!repo) return NextResponse.json({ ok: true, ignored: true, reason: "unregistered_repository" }, { status: 202 });
  if (!repo.enabled) return NextResponse.json({ ok: true, ignored: true, reason: "repository_disabled" }, { status: 202 });
  if (payload.ref && payload.ref !== `refs/heads/${repo.default_branch}`) return NextResponse.json({ ok: true, ignored: true, reason: "non_default_branch" }, { status: 202 });
  const commitSha = payload.after;
  const { data: existingJob } = await supabase.from("publishing_jobs").select("id, status").eq("repository_id", repo.id).eq("commit_sha", commitSha).in("status", ["queued", "processing", "succeeded"]).maybeSingle();
  if (existingJob) return NextResponse.json({ ok: true, duplicate: true, job_id: existingJob.id, status: existingJob.status });
  const { data: job, error: insertError } = await supabase.from("publishing_jobs").insert({ repository_id: repo.id, commit_sha: commitSha, status: "queued", trigger_source: "webhook" }).select("id").single();
  if (insertError) {
    if (insertError.code === "23505") return NextResponse.json({ ok: true, duplicate: true });
    return NextResponse.json({ error: "Failed to enqueue publishing job" }, { status: 500 });
  }
  const triggerUrl = process.env.WORKER_TRIGGER_URL;
  const sharedSecret = process.env.WORKER_SHARED_SECRET;
  if (triggerUrl && sharedSecret) {
    void fetch(triggerUrl, { method: "POST", headers: { Authorization: `Bearer ${sharedSecret}`, "Content-Type": "application/json" }, body: JSON.stringify({ job_id: job.id }) }).catch(() => {});
  }
  return NextResponse.json({ ok: true, queued: true, job_id: job.id, commit_sha: commitSha }, { status: 202 });
}
