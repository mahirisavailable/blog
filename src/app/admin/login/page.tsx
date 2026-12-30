import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LoginForm } from "@/components/dashboard/LoginForm";
import { isSupabaseConfigured } from "@/lib/utils/env";

export const metadata = {
  title: "Admin Sign In",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const configured = isSupabaseConfigured();
  const initialError =
    sp.error === "forbidden"
      ? "Your account does not have administrator access."
      : !configured
        ? "Supabase credentials are not configured in .env.local yet."
        : undefined;

  return (
    <div className="editorial-grid-bg flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Journal
        </Link>

        <div className="mt-6">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            Private CMS
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text-primary)]">
            Administrator Sign In
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Protected by Supabase Auth and server-side role verification.
          </p>
        </div>

        <LoginForm nextPath={sp.next ?? "/admin"} initialError={initialError} />
      </div>
    </div>
  );
}
