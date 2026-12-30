import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { PostsTableActions } from "@/components/dashboard/PostsTableActions";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getAdminPosts } from "@/lib/data/queries";
import { formatDate, shortSha } from "@/lib/utils/format";
import type { PostStatus } from "@/types/database";

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const statusFilter = (sp.status ?? "all") as PostStatus | "all";
  const query = (sp.q ?? "").trim();

  const posts = await getAdminPosts({ status: statusFilter, query });

  const tabs: Array<{ value: PostStatus | "all"; label: string }> = [
    { value: "all", label: "All" },
    { value: "published", label: "Published" },
    { value: "draft", label: "Drafts" },
    { value: "archived", label: "Archived" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
            {"/* Content */"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
            Articles ({posts.length})
          </h1>
        </div>
        <Link
          href="/admin/posts/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          New Article
        </Link>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <Link
              key={tab.value}
              href={tab.value === "all" ? "/admin/posts" : `/admin/posts?status=${tab.value}`}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs ${
                statusFilter === tab.value
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        <form action="/admin/posts" method="GET" className="relative">
          {statusFilter !== "all" ? (
            <input type="hidden" name="status" value={statusFilter} />
          ) : null}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Filter articles..."
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </form>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        {posts.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-[var(--text-muted)]">
            No articles found matching this filter.
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-5 py-3">Title</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Commit</th>
                <th className="px-5 py-3">Updated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {posts.map((post) => (
                <tr key={post.id} className="hover:bg-[var(--surface-secondary)]/40">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/admin/posts/${post.id}`}
                      className="font-[family-name:var(--font-bengali-heading)] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
                    >
                      {post.title}
                    </Link>
                    <p className="font-mono text-[11px] text-[var(--text-muted)]">
                      /blogs/{post.slug}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                    {post.category?.name ?? "—"}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={post.status} />
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                    {shortSha(post.source_commit_sha)}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                    {formatDate(post.updated_at)}
                  </td>
                  <td className="px-5 py-3.5">
                    <PostsTableActions post={post} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
