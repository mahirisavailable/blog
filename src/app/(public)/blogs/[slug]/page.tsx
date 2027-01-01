import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Download,
  RefreshCw,
} from "lucide-react";
import { ArticleCard } from "@/components/blog/ArticleCard";
import { CommentSection } from "@/components/blog/CommentSection";
import { ShareButton } from "@/components/blog/ShareButton";
import { TableOfContents } from "@/components/blog/TableOfContents";
import {
  getAdjacentPosts,
  getApprovedComments,
  getPostBySlug,
  getRelatedPosts,
  getSiteSettings,
} from "@/lib/data/queries";
import { convertLatexToHtml } from "@/lib/latex/converter";
import { cleanLatexPlainText, formatDate, shortSha, storagePublicUrl } from "@/lib/utils/format";
import { sanitizeArticleHtml } from "@/lib/utils/sanitize";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) {
    return { title: "Article Not Found" };
  }

  const coverUrl = storagePublicUrl("post-covers", post.cover_image_path);

  return {
    title: post.title,
    description: post.excerpt ? cleanLatexPlainText(post.excerpt) : undefined,
    alternates: { canonical: `/blogs/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt ? cleanLatexPlainText(post.excerpt) : undefined,
      publishedTime: post.published_at ?? undefined,
      modifiedTime: post.updated_at,
      images: coverUrl ? [{ url: coverUrl }] : undefined,
    },
  };
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [post, settings] = await Promise.all([
    getPostBySlug(slug),
    getSiteSettings(),
  ]);

  if (!post) {
    notFound();
  }

  // Re-convert directly from LaTeX source for dashboard-authored articles so
  // converter/sanitizer improvements apply immediately without needing a re-save.
  // Worker-published articles (source_commit_sha set) keep their immutable snapshot.
  const useFreshConversion = Boolean(
    post.content && post.content.trim() && !post.source_commit_sha
  );
  const convertedNow = useFreshConversion
    ? convertLatexToHtml(post.content, { strictMath: false })
    : null;
  const articleHtml = convertedNow
    ? convertedNow.html
    : sanitizeArticleHtml(post.content_html);
  const tocItems = convertedNow
    ? convertedNow.toc
    : Array.isArray(post.toc_json)
      ? post.toc_json
      : [];
  const readingTime = convertedNow
    ? convertedNow.readingTimeMinutes
    : post.reading_time_minutes;

  const [relatedPosts, adjacent, comments] = await Promise.all([
    getRelatedPosts(
      post.id,
      post.category_id,
      post.tags.map((t) => t.id),
      3
    ),
    getAdjacentPosts(post.published_at, post.id),
    getApprovedComments(post.id),
  ]);

  const coverUrl = storagePublicUrl("post-covers", post.cover_image_path);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.published_at ?? post.created_at,
    dateModified: post.updated_at,
    author: {
      "@type": "Person",
      name: settings.author_name,
      url: settings.portfolio_url,
    },
  };

  return (
    <article className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <div className="mb-8 flex items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
        <Link href="/blogs" className="inline-flex items-center gap-1 hover:text-[var(--accent)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          All Articles
        </Link>
        {post.category ? (
          <>
            <span>/</span>
            <Link
              href={`/category/${post.category.slug}`}
              className="hover:text-[var(--accent)]"
            >
              {post.category.name}
            </Link>
          </>
        ) : null}
      </div>

      {/* Article Header */}
      <header className="mx-auto max-w-[820px] border-b border-[var(--border)] pb-8 lg:mx-0 lg:max-w-none">
        <div className="max-w-[820px]">
          <div className="flex flex-wrap items-center gap-2.5">
            {post.category ? (
              <Link
                href={`/category/${post.category.slug}`}
                className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--accent)]"
              >
                {post.category.name}
              </Link>
            ) : null}
            {post.source_commit_sha ? (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[11px] text-[var(--text-muted)]">
                rev {shortSha(post.source_commit_sha)}
              </span>
            ) : null}
          </div>

          <h1 className="mt-5 font-[family-name:var(--font-bengali-heading)] text-3xl font-bold leading-[1.3] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[2.65rem]">
            {post.title}
          </h1>

          {post.excerpt ? (
            <p className="mt-4 font-[family-name:var(--font-bengali)] text-lg leading-[1.75] text-[var(--text-secondary)]">
              {cleanLatexPlainText(post.excerpt)}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Published {formatDate(post.published_at)}
            </span>
            {post.updated_at !== post.published_at ? (
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                Updated {formatDate(post.updated_at)}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {readingTime} min read
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/blogs?tag=${encodeURIComponent(tag.slug)}`}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {post.pdf_storage_path ? (
                <a
                  href={`/api/posts/${post.slug}/pdf`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </a>
              ) : null}
              <ShareButton title={post.title} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Grid: Centered 780-820px reading column + optional sticky ToC sidebar */}
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,820px)_240px] lg:justify-between">
        <div className="min-w-0">
          {coverUrl ? (
            <figure className="mb-10 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl}
                alt={post.title}
                className="w-full object-cover"
              />
            </figure>
          ) : null}

          {/* Mobile collapsible ToC */}
          <div className="lg:hidden">
            <TableOfContents items={tocItems} />
          </div>

          <div
            className="article-prose"
            dangerouslySetInnerHTML={{ __html: articleHtml }}
          />

          {/* Previous / Next Navigation */}
          {adjacent.previous || adjacent.next ? (
            <nav
              aria-label="Adjacent articles"
              className="mt-14 grid gap-4 border-t border-[var(--border)] pt-8 sm:grid-cols-2"
            >
              {adjacent.previous ? (
                <Link
                  href={`/blogs/${adjacent.previous.slug}`}
                  className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent-border)]"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <ArrowLeft className="h-3 w-3" />
                    Previous
                  </span>
                  <p className="mt-1.5 font-[family-name:var(--font-bengali-heading)] text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                    {adjacent.previous.title}
                  </p>
                </Link>
              ) : (
                <div />
              )}

              {adjacent.next ? (
                <Link
                  href={`/blogs/${adjacent.next.slug}`}
                  className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-right transition-colors hover:border-[var(--accent-border)]"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Next
                    <ArrowRight className="h-3 w-3" />
                  </span>
                  <p className="mt-1.5 font-[family-name:var(--font-bengali-heading)] text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                    {adjacent.next.title}
                  </p>
                </Link>
              ) : null}
            </nav>
          ) : null}

          {/* Moderated Comments */}
          <CommentSection postId={post.id} initialComments={comments} />
        </div>

        {/* Desktop sticky ToC sidebar */}
        <div className="hidden lg:block">
          <TableOfContents items={tocItems} />
        </div>
      </div>

      {/* Related Articles */}
      {relatedPosts.length > 0 ? (
        <section className="mt-20 border-t border-[var(--border)] pt-12">
          <div className="section-eyebrow">{"/* Related Articles */"}</div>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {relatedPosts.map((related) => (
              <ArticleCard key={related.id} post={related} compact />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
