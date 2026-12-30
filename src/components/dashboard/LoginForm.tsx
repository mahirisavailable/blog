"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";
import { loginAdminAction } from "@/lib/actions/admin";

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError?: string;
}) {
  const [state, action, pending] = useActionState(loginAdminAction, null);

  const errorText = state?.error ?? initialError ?? null;

  return (
    <form
      action={action}
      className="mt-8 space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7"
    >
      <input type="hidden" name="next" value={nextPath} />

      <div>
        <label
          htmlFor="email"
          className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="admin@example.com"
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      {errorText ? (
        <p
          role="alert"
          className="rounded-lg border border-[var(--error)]/40 bg-[var(--error)]/10 px-3.5 py-2.5 text-sm text-[var(--error)]"
        >
          {errorText}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        <Lock className="h-3.5 w-3.5" />
        {pending ? "Signing in..." : "Sign In"}
      </button>
    </form>
  );
}
