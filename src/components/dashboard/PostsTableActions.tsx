"use client";

import { useRouter } from "next/navigation";
import { Archive, Star, Trash2 } from "lucide-react";
import {
  deletePostAction,
  setFeaturedPostAction,
  updatePostStatusAction,
} from "@/lib/actions/admin";
import type { PostSummary } from "@/types/database";

export function PostsTableActions({ post }: { post: PostSummary }) {
  const router = useRouter();

  return (
    <div className="flex items-center justify-end gap-1.5">
      <button
        type="button"
        title={post.is_featured ? "Featured article" : "Set as featured"}
        onClick={async () => {
          await setFeaturedPostAction(post.id);
          router.refresh();
        }}
        className={`rounded-lg border p-1.5 transition-colors ${
          post.is_featured
            ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
            : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
        }`}
      >
        <Star className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        title={post.status === "archived" ? "Restore to draft" : "Archive article"}
        onClick={async () => {
          await updatePostStatusAction(
            post.id,
            post.status === "archived" ? "draft" : "archived"
          );
          router.refresh();
        }}
        className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:border-[var(--warning)] hover:text-[var(--warning)]"
      >
        <Archive className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        title="Delete article"
        onClick={async () => {
          if (!window.confirm(`Delete "${post.title}"?`)) return;
          await deletePostAction(post.id);
          router.refresh();
        }}
        className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:border-[var(--error)] hover:text-[var(--error)]"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
