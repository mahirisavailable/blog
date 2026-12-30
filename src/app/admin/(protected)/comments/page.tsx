import Link from "next/link";
import { CommentsModerator } from "@/components/dashboard/CommentsModerator";
import { getAdminComments } from "@/lib/data/queries";
import type { CommentStatus } from "@/types/database";

export default async function AdminCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const sp = await searchParams;
  const status = (sp.status ?? "pending") as CommentStatus | "all";
  const comments = await getAdminComments(status);

  const tabs: Array<{ value: CommentStatus | "all"; label: string }> = [
    { value: "pending", label: "Pending" },
    { value: "approved", label: "Approved" },
    { value: "rejected", label: "Rejected" },
    { value: "all", label: "All" },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
          {"/* Moderation */"}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
          Comments
        </h1>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.value}
            href={`/admin/comments?status=${tab.value}`}
            className={`rounded-lg border px-3 py-1.5 font-mono text-xs ${
              status === tab.value
                ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <CommentsModerator comments={comments} />
    </div>
  );
}
