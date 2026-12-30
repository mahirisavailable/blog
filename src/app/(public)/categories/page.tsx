import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Binary, BookOpen, Code2, Cpu, Sigma } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCategories, getTags } from "@/lib/data/queries";

export const metadata: Metadata = {
  title: "Categories",
  description: "Explore articles organized by mathematics, competitive programming, and computer science.",
};

export const revalidate = 60;

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  mathematics: <Sigma className="h-6 w-6" />,
  "competitive-programming": <Code2 className="h-6 w-6" />,
  "computer-science": <Cpu className="h-6 w-6" />,
  "other-topics": <Binary className="h-6 w-6" />,
};

export default async function CategoriesPage() {
  const [categories, tags] = await Promise.all([getCategories(), getTags()]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="max-w-2xl">
        <div className="section-eyebrow">{"/* Topics */"}</div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Categories
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Browse essays and proofs grouped by subject area or explore individual tags below.
        </p>
      </header>

      <div className="mt-10">
        {categories.length === 0 ? (
          <EmptyState
            title="No categories yet"
            description="Run supabase/seed.sql or add categories through the admin dashboard."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-border)]"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--accent)]">
                      {CATEGORY_ICONS[cat.slug] ?? <BookOpen className="h-6 w-6" />}
                    </div>
                    <ArrowUpRight className="h-5 w-5 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]" />
                  </div>
                  <h2 className="mt-5 font-display text-xl font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                    {cat.name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {cat.description}
                  </p>
                </div>
                <p className="mt-5 border-t border-[var(--border)] pt-3.5 font-mono text-xs text-[var(--text-muted)]">
                  {cat.post_count ?? 0}{" "}
                  {(cat.post_count ?? 0) === 1 ? "published article" : "published articles"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {tags.length > 0 ? (
        <section className="mt-16">
          <div className="section-eyebrow">{"/* Tags */"}</div>
          <div className="mt-5 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/blogs?tag=${encodeURIComponent(tag.slug)}`}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-mono text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
