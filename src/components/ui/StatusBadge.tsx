import { cn } from "@/lib/utils/format";

const STATUS_STYLES: Record<string, string> = {
  published: "border-[var(--success)]/40 bg-[var(--success)]/12 text-[var(--success)]",
  succeeded: "border-[var(--success)]/40 bg-[var(--success)]/12 text-[var(--success)]",
  approved: "border-[var(--success)]/40 bg-[var(--success)]/12 text-[var(--success)]",
  draft: "border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]",
  skipped: "border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-muted)]",
  archived: "border-[var(--warning)]/40 bg-[var(--warning)]/12 text-[var(--warning)]",
  pending: "border-[var(--warning)]/40 bg-[var(--warning)]/12 text-[var(--warning)]",
  queued: "border-[var(--warning)]/40 bg-[var(--warning)]/12 text-[var(--warning)]",
  processing: "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]",
  failed: "border-[var(--error)]/40 bg-[var(--error)]/12 text-[var(--error)]",
  rejected: "border-[var(--error)]/40 bg-[var(--error)]/12 text-[var(--error)]",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider", STATUS_STYLES[status] ?? "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]", className)}>
      {status}
    </span>
  );
}
