"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  createTagAction,
  deleteCategoryAction,
  deleteTagAction,
  saveCategoryAction,
} from "@/lib/actions/admin";
import { slugify } from "@/lib/utils/format";
import type { Category, Tag } from "@/types/database";

export function TaxonomyManager({
  categories,
  tags,
}: {
  categories: Category[];
  tags: Tag[];
}) {
  const router = useRouter();
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [tagName, setTagName] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCategoryAction(null, {
      name: catName,
      slug: catSlug || slugify(catName),
      description: catDesc,
      sort_order: categories.length + 1,
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Failed to create category.");
      return;
    }
    setCatName("");
    setCatSlug("");
    setCatDesc("");
    router.refresh();
  };

  const handleAddTag = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await createTagAction({
      name: tagName,
      slug: slugify(tagName),
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Failed to create tag.");
      return;
    }
    setTagName("");
    router.refresh();
  };

  return (
    <div className="space-y-8">
      {feedback ? (
        <div className="rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/10 px-4 py-3 text-sm text-[var(--error)]">
          {feedback}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Categories
          </h2>
          <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            {categories.length === 0 ? (
              <p className="p-6 text-sm text-[var(--text-muted)]">
                No categories added yet.
              </p>
            ) : (
              categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-start justify-between gap-4 p-4"
                >
                  <div>
                    <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      {cat.name}{" "}
                      <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                        /{cat.slug}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {cat.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete category "${cat.name}"?`)) return;
                      await deleteCategoryAction(cat.id);
                      router.refresh();
                    }}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:border-[var(--error)] hover:text-[var(--error)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <form
          onSubmit={handleAddCategory}
          className="h-fit space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5"
        >
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Add Category
          </h3>
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Category name"
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <input
            type="text"
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            placeholder="slug (auto-generated if blank)"
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <textarea
            rows={2}
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short description"
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Tags ({tags.length})
          </h2>
          <form onSubmit={handleAddTag} className="flex gap-2">
            <input
              type="text"
              required
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="New tag..."
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-semibold uppercase text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)]"
            >
              Add
            </button>
          </form>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1 font-mono text-xs text-[var(--text-primary)]"
            >
              #{tag.name}
              <button
                type="button"
                aria-label={`Delete tag ${tag.name}`}
                onClick={async () => {
                  await deleteTagAction(tag.id);
                  router.refresh();
                }}
                className="text-[var(--text-muted)] hover:text-[var(--error)]"
              >
                &times;
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
