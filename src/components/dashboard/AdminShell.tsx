"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  FileText,
  FolderTree,
  GitBranch,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { logoutAdminAction } from "@/lib/actions/admin";
import { cn } from "@/lib/utils/format";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/posts", label: "Articles", icon: FileText },
  { href: "/admin/categories", label: "Categories & Tags", icon: FolderTree },
  { href: "/admin/comments", label: "Comments", icon: MessageSquare },
  { href: "/admin/integrations", label: "GitHub Sync", icon: GitBranch },
  { href: "/admin/publishing", label: "Publishing Activity", icon: Activity },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  children,
  adminEmail,
  wordmark,
}: {
  children: React.ReactNode;
  adminEmail: string;
  wordmark: string;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[var(--bg)] lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="flex flex-col border-b border-[var(--border)] bg-[var(--surface)] lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span>{wordmark}</span>
          </Link>
          <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--accent)]">
            CMS
          </span>
        </div>

        <nav
          aria-label="Admin navigation"
          className="flex gap-1 overflow-x-auto p-3 lg:flex-1 lg:flex-col lg:overflow-y-auto"
        >
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--text-primary)] ring-1 ring-[var(--accent-border)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    active ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden space-y-3 border-t border-[var(--border)] p-4 lg:block">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-3 w-3" />
              View site
            </Link>
            <ThemeToggle />
          </div>
          <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
            {adminEmail}
          </p>
          <form action={logoutAdminAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-2 font-mono text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--error)] hover:text-[var(--error)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 lg:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-secondary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Site
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <form action={logoutAdminAction}>
              <button
                type="submit"
                className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
