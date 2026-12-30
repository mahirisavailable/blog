"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Search, X } from "lucide-react";
import type { Category, Tag } from "@/types/database";

export function ArchiveFilters({
  categories,
  tags,
  initialQuery,
  initialCategory,
  initialTag,
  initialSort,
}: {
  categories: Category[];
  tags: Tag[];
  initialQuery: string;
  initialCategory: string;
  initialTag: string;
  initialSort: "newest" | "oldest";
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);

  const navigate = (overrides: {
    q?: string;
    category?: string;
    tag?: string;
    sort?: string;
  }) => {
    const params = new URLSearchParams();
    const nextQ = overrides.q !== undefined ? overrides.q : query;
    const nextCat =
      overrides.category !== undefined ? overrides.category : initialCategory;
    const nextTag = overrides.tag !== undefined ? overrides.tag : initialTag;
    const nextSort = overrides.sort !== undefined ? overrides.sort : initialSort;

    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextCat) params.set("category", nextCat);
    if (nextTag) params.set("tag", nextTag);
    if (nextSort && nextSort !== "newest") params.set("sort", nextSort);

    const qs = params.toString();
    router.push(qs ? `/blogs?${qs}` : "/blogs");
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate({ q: query });
  };

  const hasFilters = Boolean(initialQuery || initialCategory || initialTag || initialSort === "oldest");

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_168px_136px_144px]">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Bangla or English..."
            aria-label="Search articles"
            className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </form>

        <select
          aria-label="Filter by category"
          value={initialCategory}
          onChange={(e) => navigate({ category: e.target.value })}
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by tag"
          value={initialTag}
          onChange={(e) => navigate({ tag: e.target.value })}
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="">All Tags</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.slug}>
              {tag.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort articles"
          value={initialSort}
          onChange={(e) => navigate({ sort: e.target.value })}
          className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      {hasFilters ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Active:
          </span>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              router.push("/blogs");
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            Clear filters
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
