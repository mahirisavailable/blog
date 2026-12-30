import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  FileText,
  FolderTree,
  GitBranch,
  MessageSquare,
  Plus,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getDashboardStats, getPublishingJobs } from "@/lib/data/queries";
import { formatDateTime, shortSha } from "@/lib/utils/format";

export default async function AdminOverviewPage() {
  const [stats, recentJobs] = await Promise.all([
    getDashboardStats(),
    getPublishingJobs(8),
  ]);

  const cards = [
    { label: "Total Articles", value: stats.totalPosts, icon: FileText, href: "/admin/posts" },
    { label: "Published", value: stats.publishedPosts, icon: FileText, href: "/admin/posts?status=published" },
    { label: "Drafts", value: stats.draftPosts, icon: FileText, href: "/admin/posts?status=draft" },
    { label: "Categories", value: stats.totalCategories, icon: FolderTree, href: "/admin/categories" },
    { label: "Pending Comments", value: stats.pendingComments, icon: MessageSquare, href: "/admin/comments?status=pending" },
    { label: "Connected Repos", value: stats.activeRepositories, icon: GitBranch, href: "/admin/integrations" },
    { label: "Failed Builds", value: stats.failedJobs, icon: AlertTriangle, href: "/admin/publishing" },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
            {"/* Overview */"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Editorial Dashboard
          </h1>
        </div>
        <Link
          href="/admin/posts/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          New Article
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent-border)]"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  {card.label}
                </p>
                <Icon className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <p className="mt-3 font-display text-3xl font-bold text-[var(--text-primary)]">
                {card.value}
              </p>
            </Link>
          );
        })}
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h2 className="inline-flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
            <Activity className="h-4 w-4 text-[var(--accent)]" />
            Recent Publishing Activity
          </h2>
          <Link
            href="/admin/publishing"
            className="font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            View all &rarr;
          </Link>
        </div>

        {recentJobs.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
            No automated publishing jobs recorded yet. Connect an Overleaf-synced GitHub repository under GitHub Sync.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-5 py-3">Repository</th>
                  <th className="px-5 py-3">Commit</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Triggered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {recentJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-[var(--surface-secondary)]/50">
                    <td className="px-5 py-3 font-mono text-xs text-[var(--text-primary)]">
                      {job.repository
                        ? `${job.repository.owner}/${job.repository.repository_name}`
                        : "—"}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[var(--text-secondary)]">
                      {shortSha(job.commit_sha)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[var(--text-muted)]">
                      {formatDateTime(job.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
