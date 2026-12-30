import { StatusBadge } from "@/components/ui/StatusBadge";
import { getPublishingJobs } from "@/lib/data/queries";
import { formatDateTime, shortSha } from "@/lib/utils/format";

export default async function AdminPublishingPage() {
  const jobs = await getPublishingJobs(50);

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
          {"/* Pipeline Monitor */"}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
          Publishing Activity
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Failed builds never overwrite the currently published article version.
        </p>
      </header>

      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-12 text-center text-sm text-[var(--text-muted)]">
          No publishing jobs recorded yet.
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      {job.repository?.post?.title ??
                        (job.repository
                          ? `${job.repository.owner}/${job.repository.repository_name}`
                          : "Unknown repository")}
                    </h2>
                    <StatusBadge status={job.status} />
                    <span className="rounded border border-[var(--border)] bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--text-muted)]">
                      {job.trigger_source}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-[var(--text-muted)]">
                    {job.repository
                      ? `${job.repository.owner}/${job.repository.repository_name}`
                      : "—"}{" "}
                    &middot; commit {shortSha(job.commit_sha)} &middot; retries:{" "}
                    {job.retry_count}
                  </p>
                </div>

                <div className="text-right font-mono text-[11px] text-[var(--text-muted)]">
                  <p>Queued: {formatDateTime(job.created_at)}</p>
                  {job.started_at ? (
                    <p>Started: {formatDateTime(job.started_at)}</p>
                  ) : null}
                  {job.completed_at ? (
                    <p>Finished: {formatDateTime(job.completed_at)}</p>
                  ) : null}
                </div>
              </div>

              {job.error_message ? (
                <div className="mt-3 rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/10 px-4 py-2.5 font-mono text-xs text-[var(--error)]">
                  {job.error_message}
                </div>
              ) : null}

              {job.diagnostics_json && job.diagnostics_json.length > 0 ? (
                <details className="mt-3">
                  <summary className="cursor-pointer font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)]">
                    View diagnostics ({job.diagnostics_json.length})
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {job.diagnostics_json.map((d, i) => (
                      <li
                        key={i}
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px] text-[var(--text-secondary)]"
                      >
                        <span
                          className={
                            d.level === "error"
                              ? "text-[var(--error)]"
                              : d.level === "warning"
                                ? "text-[var(--warning)]"
                                : "text-[var(--text-muted)]"
                          }
                        >
                          [{d.code}]
                        </span>{" "}
                        {d.message}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
