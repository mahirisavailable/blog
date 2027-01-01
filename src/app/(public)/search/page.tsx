import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Calendar, Clock, Search } from "lucide-react";
import { HighlightMatch } from "@/components/blog/HighlightMatch";
import { EmptyState } from "@/components/ui/EmptyState";
import { searchPublishedPosts } from "@/lib/data/queries";
import { cleanLatexPlainText, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Search",
  description: "Search mathematical and technical articles in Bangla and English.",
};

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.q ?? "").trim();

  const results = query
    ? await searchPublishedPosts({ query, limit: 30 })
    : [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <header>
        <div className="section-eyebrow">{"/* Search */"}</div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Search Articles
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Search across titles, excerpts, categories, tags, and full article content in Bangla or English.
        </p>

        <form action="/search" method="GET" className="mt-6 flex gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              autoFocus
              placeholder="e.g. কবুতরখোপ, combinatorics, segment tree..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] py-3 pl-10 pr-4 font-[family-name:var(--font-bengali)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-5 py-3 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Search
          </button>
        </form>
      </header>

      <div className="mt-10">
        {!query ? (
          <EmptyState
            title="Start typing to search"
            description="Supports both Bengali Unicode script and English technical terms."
            icon={<Search className="h-5 w-5" />}
          />
        ) : results.length === 0 ? (
          <EmptyState
            title={`No matches for "${query}"`}
            description="Try a shorter keyword, check spelling, or browse categories."
            icon={<Search className="h-5 w-5" />}
          />
        ) : (
          <div className="space-y-4">
            <p className="font-mono text-xs text-[var(--text-muted)]">
              Found {results.length} {results.length === 1 ? "result" : "results"} for &ldquo;{query}&rdquo;
            </p>
            {results.map((post) => (
              <article
                key={post.id}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent-border)] sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
                  {post.category ? (
                    <span className="rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]">
                      {post.category.name}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDate(post.published_at)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {post.reading_time_minutes} min
                  </span>
                </div>

                <h2 className="mt-3 font-[family-name:var(--font-bengali-heading)] text-xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  <Link href={`/blogs/${post.slug}`} className="inline-flex items-start gap-2">
                    <HighlightMatch text={post.title} query={query} />
                    <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 opacity-60" />
                  </Link>
                </h2>

                {post.excerpt ? (
                  <p className="mt-2 font-[family-name:var(--font-bengali)] text-sm leading-relaxed text-[var(--text-secondary)]">
                    <HighlightMatch text={cleanLatexPlainText(post.excerpt)} query={query} />
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
