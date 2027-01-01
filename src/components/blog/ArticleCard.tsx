import Link from "next/link";
import { ArrowUpRight, Calendar, Clock } from "lucide-react";
import { cleanLatexPlainText, formatDate, storagePublicUrl } from "@/lib/utils/format";
import type { PostSummary } from "@/types/database";

export function ArticleCard({
  post,
  compact = false,
}: {
  post: PostSummary;
  compact?: boolean;
}) {
  const coverUrl = storagePublicUrl("post-covers", post.cover_image_path);

  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-border)] sm:p-6">
      <div>
        {coverUrl && !compact ? (
          <Link
            href={`/blogs/${post.slug}`}
            className="mb-4 block overflow-hidden rounded-xl border border-[var(--border)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverUrl}
              alt={post.title}
              className="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          </Link>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {post.category ? (
            <Link
              href={`/category/${post.category.slug}`}
              className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-on-fill)]"
            >
              {post.category.name}
            </Link>
          ) : null}

          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
            <Calendar className="h-3 w-3" />
            {formatDate(post.published_at)}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
            <Clock className="h-3 w-3" />
            {post.reading_time_minutes} min read
          </span>
        </div>

        <h3 className="mt-3.5 font-[family-name:var(--font-bengali-heading)] text-xl font-semibold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
          <Link href={`/blogs/${post.slug}`} className="focus:outline-none">
            {post.title}
          </Link>
        </h3>

        {post.excerpt ? (
          <p className="mt-2.5 line-clamp-3 font-[family-name:var(--font-bengali)] text-sm leading-relaxed text-[var(--text-secondary)]">
            {cleanLatexPlainText(post.excerpt)}
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
        <div className="flex flex-wrap gap-1.5">
          {post.tags.slice(0, 3).map((tag) => (
            <Link
              key={tag.id}
              href={`/blogs?tag=${encodeURIComponent(tag.slug)}`}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              #{tag.name}
            </Link>
          ))}
        </div>

        <Link
          href={`/blogs/${post.slug}`}
          className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-medium text-[var(--text-secondary)] transition-colors group-hover:text-[var(--accent)]"
          aria-label={`Read ${post.title}`}
        >
          Read
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </article>
  );
}
