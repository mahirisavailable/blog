import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ArticleCard } from "@/components/blog/ArticleCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCategoryBySlug, getPublishedPosts } from "@/lib/data/queries";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category Not Found" };
  return {
    title: category.name,
    description: category.description || `Articles filed under ${category.name}.`,
  };
}

export default async function CategoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const sort: "newest" | "oldest" = sp.sort === "oldest" ? "oldest" : "newest";

  const category = await getCategoryBySlug(slug);
  if (!category) {
    notFound();
  }

  const { posts, total } = await getPublishedPosts({
    categorySlug: category.slug,
    page: 1,
    pageSize: 30,
    sort,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <Link
        href="/categories"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Categories
      </Link>

      <header className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
            {total} {total === 1 ? "article" : "articles"}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {category.description}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <Link
            href={`/category/${category.slug}`}
            className={`rounded-lg border px-3 py-1.5 ${
              sort === "newest"
                ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-secondary)]"
            }`}
          >
            Newest
          </Link>
          <Link
            href={`/category/${category.slug}?sort=oldest`}
            className={`rounded-lg border px-3 py-1.5 ${
              sort === "oldest"
                ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-secondary)]"
            }`}
          >
            Oldest
          </Link>
        </div>
      </header>

      <div className="mt-8">
        {posts.length === 0 ? (
          <EmptyState
            title={`No articles in ${category.name} yet`}
            description="Check back soon or browse the complete archive for other topics."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <ArticleCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
