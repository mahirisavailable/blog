"use client";

import { useState, type FormEvent } from "react";
import { MessageSquare, Send } from "lucide-react";
import { formatDate } from "@/lib/utils/format";
import type { PublicComment } from "@/types/database";

export function CommentSection({
  postId,
  initialComments,
}: {
  postId: string;
  initialComments: PublicComment[];
}) {
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [content, setContent] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_id: postId,
          author_name: authorName,
          author_email: authorEmail,
          content,
          website,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Could not submit your comment.",
        });
      } else {
        setFeedback({
          type: "success",
          text:
            data.message ??
            "Comment submitted! It will appear once approved by the author.",
        });
        setAuthorName("");
        setAuthorEmail("");
        setContent("");
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while submitting comment.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="comments" className="mt-16 border-t border-[var(--border)] pt-12">
      <div className="section-eyebrow">
        <span className="inline-flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5" />
          Discussion ({initialComments.length})
        </span>
      </div>

      {initialComments.length > 0 ? (
        <div className="mt-6 space-y-4">
          {initialComments.map((comment) => (
            <div
              key={comment.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {comment.author_name}
                </p>
                <time className="font-mono text-[11px] text-[var(--text-muted)]">
                  {formatDate(comment.created_at)}
                </time>
              </div>
              <p className="mt-2.5 whitespace-pre-wrap font-[family-name:var(--font-bengali)] text-sm leading-relaxed text-[var(--text-secondary)]">
                {comment.content}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-5 text-sm text-[var(--text-muted)]">
          No comments yet. Share a thought, question, or correction below.
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Leave a Comment
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Your email address is kept private and never displayed publicly. All
          comments are reviewed before appearing.
        </p>

        {/* Hidden honeypot field to trap spam bots */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="comment-name"
              className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Name *
            </label>
            <input
              id="comment-name"
              type="text"
              required
              maxLength={80}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="comment-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Email (private) *
            </label>
            <input
              id="comment-email"
              type="email"
              required
              maxLength={254}
              value={authorEmail}
              onChange={(e) => setAuthorEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="comment-content"
            className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
          >
            Comment *
          </label>
          <textarea
            id="comment-content"
            required
            rows={4}
            minLength={4}
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your question or feedback in Bangla or English..."
            className="mt-1.5 w-full resize-y rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 font-[family-name:var(--font-bengali)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {feedback ? (
          <p
            role="status"
            className={`mt-4 rounded-lg border px-3.5 py-2.5 text-sm ${
              feedback.type === "success"
                ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
                : "border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]"
            }`}
          >
            {feedback.text}
          </p>
        ) : null}

        <div className="mt-5">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? "Submitting..." : "Post Comment"}
          </button>
        </div>
      </form>
    </section>
  );
}
