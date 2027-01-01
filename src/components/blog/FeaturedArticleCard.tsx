import Link from "next/link";
import { ArrowRight, Calendar, Clock, FileText } from "lucide-react";
import { cleanLatexPlainText, formatDate, storagePublicUrl } from "@/lib/utils/format";
import type { PostSummary } from "@/types/database";

export function FeaturedArticleCard({ post }: { post: PostSummary }) {
  const coverUrl = storagePublicUrl("post-covers", post.cover_image_path);

  return (
    <article className="group grid overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent-border)] lg:grid-cols-12">
      <div
        className={`flex flex-col justify-between p-6 sm:p-8 lg:p-10 ${
          coverUrl ? "lg:col-span-7" : "lg:col-span-12"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--accent)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              Featured
            </span>
            {post.category ? (
              <Link
                href={`/category/${post.category.slug}`}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                {post.category.name}
              </Link>
            ) : null}
          </div>

          <h2 className="mt-5 font-[family-name:var(--font-bengali-heading)] text-2xl font-bold leading-snug tracking-tight text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)] sm:text-3xl">
            <Link href={`/blogs/${post.slug}`}>{post.title}</Link>
          </h2>

          {post.excerpt ? (
            <p className="mt-4 max-w-2xl font-[family-name:var(--font-bengali)] text-base leading-[1.85] text-[var(--text-secondary)]">
              {cleanLatexPlainText(post.excerpt)}
            </p>
          ) : null}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(post.published_at)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {post.reading_time_minutes} min read
            </span>
            {post.pdf_storage_path ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <FileText className="h-3.5 w-3.5" />
                PDF included
              </span>
            ) : null}
          </div>

          <Link
            href={`/blogs/${post.slug}`}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Read Article
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {coverUrl ? (
        <Link
          href={`/blogs/${post.slug}`}
          className="relative block min-h-[220px] border-t border-[var(--border)] lg:col-span-5 lg:border-l lg:border-t-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt={post.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>
      ) : null}
    </article>
  );
}
