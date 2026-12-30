import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveFilters } from "@/components/blog/ArchiveFilters";
import { ArticleCard } from "@/components/blog/ArticleCard";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getCategories,
  getPublishedPosts,
  getTags,
  searchPublishedPosts,
} from "@/lib/data/queries";

export const metadata: Metadata = {
  title: "Articles",
  description:
    "Browse all published articles on mathematics, competitive programming, and computer science written in Bangla.",
};

export const dynamic = "force-dynamic";

export default async function BlogsArchivePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    tag?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const categorySlug = (params.category ?? "").trim();
  const tagSlug = (params.tag ?? "").trim();
  const sort: "newest" | "oldest" = params.sort === "oldest" ? "oldest" : "newest";
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 9;

  const [categories, tags] = await Promise.all([getCategories(), getTags()]);

  const postsResult = query
    ? {
        posts: await searchPublishedPosts({ query, categorySlug, tagSlug, limit: 30 }),
        total: 0,
      }
    : await getPublishedPosts({
        page,
        pageSize,
        categorySlug: categorySlug || undefined,
        tagSlug: tagSlug || undefined,
        sort,
      });

  const posts = postsResult.posts;
  const totalPages = query ? 1 : Math.max(1, Math.ceil(postsResult.total / pageSize));

  const buildPageHref = (nextPage: number) => {
    const sp = new URLSearchParams();
    if (query) sp.set("q", query);
    if (categorySlug) sp.set("category", categorySlug);
    if (tagSlug) sp.set("tag", tagSlug);
    if (sort !== "newest") sp.set("sort", sort);
    if (nextPage > 1) sp.set("page", String(nextPage));
    const qs = sp.toString();
    return qs ? `/blogs?${qs}` : "/blogs";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="max-w-2xl">
        <div className="section-eyebrow">{"/* Archive */"}</div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          All Articles
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Mathematical essays, proofs, algorithms, and computer science notes.
          Filter by category, tag, or search in Bangla and English.
        </p>
      </header>

      <div className="mt-8">
        <ArchiveFilters
          categories={categories}
          tags={tags}
          initialQuery={query}
          initialCategory={categorySlug}
          initialTag={tagSlug}
          initialSort={sort}
        />
      </div>

      <div className="mt-8">
        {posts.length === 0 ? (
          <EmptyState
            title="No articles found"
            description={
              query || categorySlug || tagSlug
                ? "Try clearing one or more filters or searching with different keywords."
                : "No articles have been published yet."
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <ArticleCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>

      {!query && totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="mt-12 flex items-center justify-center gap-2"
        >
          {page > 1 ? (
            <Link
              href={buildPageHref(page - 1)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 font-mono text-xs text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              &larr; Previous
            </Link>
          ) : null}
          <span className="px-3 font-mono text-xs text-[var(--text-muted)]">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={buildPageHref(page + 1)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 font-mono text-xs text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Next &rarr;
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
