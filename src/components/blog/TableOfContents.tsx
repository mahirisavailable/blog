"use client";

import { useEffect, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import type { TocItem } from "@/types/database";
import { cn } from "@/lib/utils/format";

export function TableOfContents({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible?.target.id) {
          setActiveId(visible.target.id);
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0.1 }
    );

    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  const listMarkup = (
    <ul className="space-y-1.5 text-sm">
      {items.map((item) => {
        const active = activeId === item.id;
        return (
          <li
            key={item.id}
            style={{ paddingLeft: `${(item.level - 2) * 12}px` }}
          >
            <a
              href={`#${item.id}`}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "block rounded-md border-l-2 py-1 pl-3 pr-2 font-[family-name:var(--font-bengali)] text-[13px] leading-snug transition-colors",
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              )}
            >
              {item.text}
            </a>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Mobile collapsible ToC */}
      <div className="mb-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="flex w-full items-center justify-between px-4 py-3 font-mono text-xs font-medium uppercase tracking-wider text-[var(--text-primary)]"
        >
          <span className="inline-flex items-center gap-2">
            <List className="h-4 w-4 text-[var(--accent)]" />
            Table of Contents
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-[var(--text-muted)] transition-transform",
              mobileOpen && "rotate-180"
            )}
          />
        </button>
        {mobileOpen ? (
          <div className="border-t border-[var(--border)] px-3 py-3">
            {listMarkup}
          </div>
        ) : null}
      </div>

      {/* Desktop sticky sidebar ToC */}
      <aside
        aria-label="Table of contents"
        className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
      >
        <p className="mb-3 flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
          <List className="h-3.5 w-3.5 text-[var(--accent)]" />
          On this page
        </p>
        {listMarkup}
      </aside>
    </>
  );
}
