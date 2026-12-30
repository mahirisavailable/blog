import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SiteSettings } from "@/types/database";

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-20 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <Link href="/" className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              <span>{settings.wordmark}</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
              {settings.author_tagline || "An independent digital journal covering mathematics, competitive programming, and computer science in Bangla."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 md:col-span-6 md:justify-self-end">
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">Navigation</p>
              <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                <li><Link href="/" className="hover:text-[var(--text-primary)]">Home</Link></li>
                <li><Link href="/blogs" className="hover:text-[var(--text-primary)]">Articles</Link></li>
                <li><Link href="/categories" className="hover:text-[var(--text-primary)]">Categories</Link></li>
                <li><Link href="/search" className="hover:text-[var(--text-primary)]">Search</Link></li>
                <li><Link href="/about" className="hover:text-[var(--text-primary)]">About</Link></li>
              </ul>
            </div>
            <div>
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">Elsewhere</p>
              <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                <li><a href={settings.portfolio_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">Portfolio <ArrowUpRight className="h-3.5 w-3.5" /></a></li>
                <li><a href={settings.github_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">GitHub <ArrowUpRight className="h-3.5 w-3.5" /></a></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>&copy; {year} {settings.author_name}. Written in Bangla &amp; English.</p>
          <p className="font-mono">Typeset with KaTeX &amp; XeLaTeX</p>
        </div>
      </div>
    </footer>
  );
}
