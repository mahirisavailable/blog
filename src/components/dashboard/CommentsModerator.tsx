"use client";

import { useRouter } from "next/navigation";
import { Check, Trash2, X } from "lucide-react";
import {
  deleteCommentAction,
  moderateCommentAction,
} from "@/lib/actions/admin";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDateTime } from "@/lib/utils/format";
import type { AdminComment } from "@/types/database";

export function CommentsModerator({ comments }: { comments: AdminComment[] }) {
  const router = useRouter();

  if (comments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--text-muted)]">
        No comments in this view.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {comments.map((comment) => (
        <div
          key={comment.id}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {comment.author_name}
                </p>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  &lt;{comment.author_email}&gt;
                </span>
                <StatusBadge status={comment.status} />
              </div>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                On{" "}
                <span className="text-[var(--text-secondary)]">
                  {comment.post?.title ?? "Unknown article"}
                </span>{" "}
                &middot; {formatDateTime(comment.created_at)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {comment.status !== "approved" ? (
                <button
                  type="button"
                  onClick={async () => {
                    await moderateCommentAction(comment.id, "approved");
                    router.refresh();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--success)]/40 bg-[var(--success)]/10 px-2.5 py-1.5 font-mono text-[11px] text-[var(--success)] hover:bg-[var(--success)]/20"
                >
                  <Check className="h-3.5 w-3.5" />
                  Approve
                </button>
              ) : null}
              {comment.status !== "rejected" ? (
                <button
                  type="button"
                  onClick={async () => {
                    await moderateCommentAction(comment.id, "rejected");
                    router.refresh();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-2.5 py-1.5 font-mono text-[11px] text-[var(--warning)] hover:bg-[var(--warning)]/20"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Delete comment"
                onClick={async () => {
                  if (!window.confirm("Delete this comment permanently?")) return;
                  await deleteCommentAction(comment.id);
                  router.refresh();
                }}
                className="inline-flex items-center rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:border-[var(--error)] hover:text-[var(--error)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="mt-3 whitespace-pre-wrap rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 font-[family-name:var(--font-bengali)] text-sm text-[var(--text-secondary)]">
            {comment.content}
          </p>
        </div>
      ))}
    </div>
  );
}
