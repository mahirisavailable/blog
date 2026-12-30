"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  GitBranch,
  Plus,
  Power,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  deleteRepositoryAction,
  registerRepositoryAction,
  toggleRepositoryAction,
  triggerRepositorySyncAction,
} from "@/lib/actions/admin";
import { formatDateTime, shortSha } from "@/lib/utils/format";
import type { PostSummary, SourceRepository } from "@/types/database";

export function IntegrationsManager({
  repositories,
  posts,
  webhookUrl,
}: {
  repositories: SourceRepository[];
  posts: PostSummary[];
  webhookUrl: string;
}) {
  const router = useRouter();
  const [owner, setOwner] = useState("mahirisavailable");
  const [repoName, setRepoName] = useState("");
  const [branch, setBranch] = useState("main");
  const [mainTex, setMainTex] = useState("main.tex");
  const [postId, setPostId] = useState("");
  const [githubId, setGithubId] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await registerRepositoryAction({
      owner,
      repository_name: repoName,
      default_branch: branch,
      main_tex_file: mainTex,
      post_id: postId || null,
      github_repository_id: githubId ? Number(githubId) : undefined,
      enabled: true,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error ?? "Registration failed." });
      return;
    }
    setRepoName("");
    setGithubId("");
    setPostId("");
    setFeedback({
      type: "success",
      text: "Repository registered. Configure its GitHub push webhook to enable automatic publishing.",
    });
    router.refresh();
  };

  return (
    <div className="space-y-8">
      {/* Webhook Endpoint Info */}
      <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
          GitHub Webhook Payload URL
        </p>
        <code className="mt-2 block break-all rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)]">
          {webhookUrl}
        </code>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Content type: <code className="font-mono">application/json</code> &middot; Events: <code className="font-mono">push</code> &middot; Secret: match <code className="font-mono">GITHUB_WEBHOOK_SECRET</code>.
        </p>
      </div>

      {feedback ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
              : "border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Registered Repositories */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Connected Repositories ({repositories.length})
          </h2>

          {repositories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              No Overleaf-synced GitHub repositories registered yet.
            </div>
          ) : (
            <div className="space-y-3">
              {repositories.map((repo) => (
                <div
                  key={repo.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <GitBranch className="h-4 w-4 text-[var(--accent)]" />
                        <p className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                          {repo.owner}/{repo.repository_name}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                            repo.enabled
                              ? "bg-[var(--success)]/15 text-[var(--success)]"
                              : "bg-[var(--surface-secondary)] text-[var(--text-muted)]"
                          }`}
                        >
                          {repo.enabled ? "active" : "paused"}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-xs text-[var(--text-muted)]">
                        branch: {repo.default_branch} &middot; entry: {repo.main_tex_file} &middot; last commit: {shortSha(repo.last_synced_commit)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        Linked article:{" "}
                        {repo.post ? (
                          <span className="font-medium text-[var(--text-primary)]">
                            {repo.post.title}
                          </span>
                        ) : (
                          <span className="italic text-[var(--text-muted)]">
                            Auto-create on first build
                          </span>
                        )}
                      </p>
                      {repo.last_synced_at ? (
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          Synced {formatDateTime(repo.last_synced_at)}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={syncingId === repo.id}
                        onClick={async () => {
                          setSyncingId(repo.id);
                          const res = await triggerRepositorySyncAction(repo.id);
                          setSyncingId(null);
                          setFeedback({
                            type: res.ok ? "success" : "error",
                            text:
                              res.error ??
                              "Publishing job queued for latest commit.",
                          });
                          router.refresh();
                        }}
                        title="Trigger manual sync"
                        className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] p-2 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-on-fill)]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            syncingId === repo.id ? "animate-spin" : ""
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleRepositoryAction(repo.id, !repo.enabled);
                          router.refresh();
                        }}
                        title={repo.enabled ? "Pause sync" : "Enable sync"}
                        className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-secondary)] hover:border-[var(--accent)]"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Disconnect ${repo.owner}/${repo.repository_name}?`
                            )
                          )
                            return;
                          await deleteRepositoryAction(repo.id);
                          router.refresh();
                        }}
                        title="Disconnect repository"
                        className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-muted)] hover:border-[var(--error)] hover:text-[var(--error)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Register Repository Form */}
        <form
          onSubmit={handleRegister}
          className="h-fit space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5"
        >
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Register GitHub Repository
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                Owner *
              </label>
              <input
                type="text"
                required
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                Repository *
              </label>
              <input
                type="text"
                required
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                placeholder="pigeonhole-article"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                Branch
              </label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                Main .tex File
              </label>
              <input
                type="text"
                value={mainTex}
                onChange={(e) => setMainTex(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[var(--text-secondary)]">
              Link Existing Article (optional)
            </label>
            <select
              value={postId}
              onChange={(e) => setPostId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="">Auto-create draft from blog.yaml</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[var(--text-secondary)]">
              GitHub Repo ID (optional, auto-fetched)
            </label>
            <input
              type="number"
              value={githubId}
              onChange={(e) => setGithubId(e.target.value)}
              placeholder="Auto-resolved via GitHub API"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? "Registering..." : "Connect Repository"}
          </button>
        </form>
      </div>
    </div>
  );
}
