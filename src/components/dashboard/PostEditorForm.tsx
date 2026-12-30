"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { deletePostAction, savePostAction } from "@/lib/actions/admin";
import { formatDateTime, shortSha, slugify } from "@/lib/utils/format";
import type {
  Category,
  PostStatus,
  PostVersion,
  PostWithRelations,
  Tag,
} from "@/types/database";

export function PostEditorForm({
  post,
  categories,
  tags,
  versions = [],
}: {
  post?: PostWithRelations | null;
  categories: Category[];
  tags: Tag[];
  versions?: PostVersion[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [categoryId, setCategoryId] = useState(post?.category_id ?? "");
  const [status, setStatus] = useState<PostStatus>(post?.status ?? "draft");
  const [isFeatured, setIsFeatured] = useState(post?.is_featured ?? false);
  const [coverPath, setCoverPath] = useState(post?.cover_image_path ?? "");
  const [content, setContent] = useState(post?.content ?? "");
  const [selectedTags, setSelectedTags] = useState<string[]>(
    post?.tags.map((t) => t.id) ?? []
  );

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const toggleTag = (id: string) => {
    setSelectedTags((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const res = await savePostAction(post?.id ?? null, {
      title,
      slug: slug || slugify(title),
      excerpt,
      category_id: categoryId || null,
      status,
      is_featured: isFeatured,
      cover_image_path: coverPath || null,
      content,
      tag_ids: selectedTags,
    });

    setSaving(false);
    if (!res.ok) {
      setMessage({ type: "error", text: res.error ?? "Save failed." });
      return;
    }

    setMessage({ type: "success", text: "Article saved successfully." });
    if (!post && res.data?.id) {
      router.push(`/admin/posts/${res.data.id}`);
    } else {
      router.refresh();
    }
  };

  const handleSync = async () => {
    if (!post) return;
    setSyncing(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/posts/${post.id}/sync`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; commit_sha?: string };
      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Sync failed." });
      } else {
        setMessage({
          type: "success",
          text: `Queued publishing job for commit ${shortSha(data.commit_sha)}.`,
        });
        router.refresh();
      }
    } catch {
      setMessage({ type: "error", text: "Network error triggering sync." });
    } finally {
      setSyncing(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    if (!post) return;
    if (!window.confirm("Restore this previous version to the live article?")) {
      return;
    }
    setRestoringId(versionId);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/posts/${post.id}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version_id: versionId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Restore failed." });
      } else {
        setMessage({ type: "success", text: "Previous version restored." });
        router.refresh();
      }
    } catch {
      setMessage({ type: "error", text: "Failed to restore version." });
    } finally {
      setRestoringId(null);
    }
  };

  const handleDelete = async () => {
    if (!post) return;
    if (!window.confirm(`Permanently delete "${post.title}"?`)) return;
    const res = await deletePostAction(post.id);
    if (res.ok) {
      router.push("/admin/posts");
      router.refresh();
    } else {
      setMessage({ type: "error", text: res.error ?? "Delete failed." });
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {post ? "Edit Article" : "New Article"}
          </h1>
          {post?.source_commit_sha ? (
            <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
              Last published commit: {shortSha(post.source_commit_sha)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {post && post.status === "published" ? (
            <a
              href={`/blogs/${post.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Live
            </a>
          ) : null}
          {post?.source_repository ? (
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 font-mono text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-on-fill)] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              Sync GitHub
            </button>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Article"}
          </button>
        </div>
      </div>

      {message ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
              : "border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main content column */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Title (Bangla or English) *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. কবুতরখোপ নীতি (Pigeonhole Principle)"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 font-[family-name:var(--font-bengali-heading)] text-base text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                URL Slug (English lowercase) *
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="pigeonhole-principle"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Excerpt / Short Description
              </label>
              <textarea
                rows={3}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="A concise summary shown on article cards and search results."
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 font-[family-name:var(--font-bengali)] text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                LaTeX Source Content
              </label>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                Supports sections, theorems, proofs, KaTeX math &amp; Bangla
              </span>
            </div>
            <textarea
              rows={20}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`\\section{ভূমিকা}\nধরি $n \\ge 1$ একটি ধনাত্মক পূর্ণসংখ্যা...`}
              className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--code-bg)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {post && post.diagnostics_json?.length > 0 ? (
            <div className="rounded-2xl border border-[var(--warning)]/40 bg-[var(--surface)] p-5">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--warning)]">
                LaTeX Diagnostics ({post.diagnostics_json.length})
              </h2>
              <ul className="mt-3 space-y-2 text-xs">
                {post.diagnostics_json.map((d, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[var(--text-secondary)]"
                  >
                    <span
                      className={
                        d.level === "error"
                          ? "text-[var(--error)]"
                          : "text-[var(--warning)]"
                      }
                    >
                      [{d.code}]
                    </span>{" "}
                    {d.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Metadata sidebar */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Publication Settings
            </h2>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PostStatus)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Cover Image Path / URL
              </label>
              <input
                type="text"
                value={coverPath}
                onChange={(e) => setCoverPath(e.target.value)}
                placeholder="covers/my-article.png or https://..."
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span className="text-[var(--text-primary)]">
                Feature on homepage
              </span>
            </label>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Tags
            </h2>
            {tags.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                No tags created yet. Add them in Categories &amp; Tags.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {tags.map((tag) => {
                  const selected = selectedTags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        selected
                          ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {post && versions.length > 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Version History ({versions.length})
              </h2>
              <ul className="mt-3 divide-y divide-[var(--border)]">
                {versions.map((ver) => (
                  <li
                    key={ver.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <p className="font-mono text-xs text-[var(--text-primary)]">
                        {shortSha(ver.commit_sha)}
                      </p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)]">
                        {formatDateTime(ver.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestore(ver.id)}
                      disabled={restoringId === ver.id}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] px-2 py-1 font-mono text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {post ? (
            <button
              type="button"
              onClick={handleDelete}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--error)]/40 bg-[var(--surface)] px-4 py-2.5 font-mono text-xs font-medium text-[var(--error)] hover:bg-[var(--error)]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Article
            </button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
