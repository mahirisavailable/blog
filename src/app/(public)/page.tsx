import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Binary,
  BookOpen,
  Code2,
  Cpu,
  Sigma,
} from "lucide-react";
import { ArticleCard } from "@/components/blog/ArticleCard";
import { FeaturedArticleCard } from "@/components/blog/FeaturedArticleCard";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getCategories,
  getFeaturedPost,
  getPublishedPosts,
  getSiteSettings,
} from "@/lib/data/queries";
import { isSupabaseConfigured } from "@/lib/utils/env";

export const revalidate = 60;

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  mathematics: <Sigma className="h-5 w-5" />,
  "competitive-programming": <Code2 className="h-5 w-5" />,
  "computer-science": <Cpu className="h-5 w-5" />,
  "other-topics": <Binary className="h-5 w-5" />,
};

const DEFAULT_CATEGORY_DESCRIPTIONS = [
  {
    name: "Mathematics",
    slug: "mathematics",
    description:
      "Proofs, number theory, combinatorics, linear algebra, and calculus written in Bangla.",
  },
  {
    name: "Competitive Programming",
    slug: "competitive-programming",
    description:
      "Algorithms, data structures, problem-solving patterns, and contest editorials.",
  },
  {
    name: "Computer Science",
    slug: "computer-science",
    description:
      "Foundations of computation, complexity theory, and systems thinking.",
  },
  {
    name: "Other Topics",
    slug: "other-topics",
    description:
      "Essays on learning, technical writing, and curiosity-driven explorations.",
  },
];

export default async function HomePage() {
  const [settings, featuredPost, categories] = await Promise.all([
    getSiteSettings(),
    getFeaturedPost(),
    getCategories(),
  ]);

  const { posts: recentPosts } = await getPublishedPosts({
    page: 1,
    pageSize: 6,
    excludeId: featuredPost?.id,
  });

  const displayCategories =
    categories.length > 0
      ? categories
      : DEFAULT_CATEGORY_DESCRIPTIONS.map((c) => ({ ...c, post_count: 0 }));

  const configured = isSupabaseConfigured();

  return (
    <div className="editorial-grid-bg">
      {/* Hero Section */}
      <section className="border-b border-[var(--border)]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              Personal Mathematical Journal
            </div>

            <h1 className="mt-6 font-display text-3xl font-bold leading-[1.15] tracking-tight text-[var(--text-primary)] sm:text-5xl">
              {settings.hero_title}
            </h1>

            <p className="mt-5 font-[family-name:var(--font-bengali)] text-lg leading-relaxed text-[var(--text-secondary)] sm:text-xl">
              {settings.hero_subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/blogs"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                Explore Articles
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                About the Author
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Article */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="section-eyebrow">{"/* Featured Article */"}</div>
        <div className="mt-6">
          {featuredPost ? (
            <FeaturedArticleCard post={featuredPost} />
          ) : (
            <EmptyState
              title={
                configured
                  ? "No featured article published yet"
                  : "Connect Supabase to publish articles"
              }
              description={
                configured
                  ? "Publish your first LaTeX article from Overleaf or the admin dashboard to feature it here."
                  : "Add your Supabase environment variables and run the SQL migrations in supabase/migrations/ to bring this journal live."
              }
              icon={<BookOpen className="h-5 w-5" />}
              action={
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-4 py-2 font-mono text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  Open Admin Dashboard
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
          )}
        </div>
      </section>

      {/* Recent Articles */}
      {recentPosts.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="section-eyebrow flex-1">{"/* Recent Writings */"}</div>
            <Link
              href="/blogs"
              className="shrink-0 font-mono text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
            >
              View archive &rarr;
            </Link>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {recentPosts.map((post) => (
              <ArticleCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="section-eyebrow flex-1">{"/* Categories */"}</div>
          <Link
            href="/categories"
            className="shrink-0 font-mono text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            All categories &rarr;
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {displayCategories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/category/${cat.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-border)]"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--accent)] transition-colors group-hover:border-[var(--accent-border)]">
                  {CATEGORY_ICONS[cat.slug] ?? <BookOpen className="h-5 w-5" />}
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {cat.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 font-mono text-[11px] text-[var(--text-muted)]">
                <span>
                  {cat.post_count ?? 0}{" "}
                  {(cat.post_count ?? 0) === 1 ? "article" : "articles"}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
