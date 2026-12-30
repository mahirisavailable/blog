"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { saveSiteSettingsAction } from "@/lib/actions/admin";
import type { SiteSettings } from "@/types/database";

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const router = useRouter();
  const [form, setForm] = useState({
    site_name: settings.site_name,
    wordmark: settings.wordmark,
    hero_title: settings.hero_title,
    hero_subtitle: settings.hero_subtitle,
    author_name: settings.author_name,
    author_tagline: settings.author_tagline,
    author_bio: settings.author_bio,
    portfolio_url: settings.portfolio_url,
    github_url: settings.github_url,
    auto_publish_enabled: settings.auto_publish_enabled,
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await saveSiteSettingsAction(form);
    setSaving(false);
    if (!res.ok) {
      setStatus({ type: "err", text: res.error ?? "Failed to save settings." });
      return;
    }
    setStatus({ type: "ok", text: "Publication settings updated." });
    router.refresh();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Site Name
          </label>
          <input
            type="text"
            required
            value={form.site_name}
            onChange={(e) => setForm({ ...form, site_name: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Header Wordmark
          </label>
          <input
            type="text"
            required
            value={form.wordmark}
            onChange={(e) => setForm({ ...form, wordmark: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
          />
        </div>
      </div>

      <div>
        <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          Hero Headline
        </label>
        <input
          type="text"
          required
          value={form.hero_title}
          onChange={(e) => setForm({ ...form, hero_title: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div>
        <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          Hero Subtitle
        </label>
        <input
          type="text"
          required
          value={form.hero_subtitle}
          onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Author Name
          </label>
          <input
            type="text"
            required
            value={form.author_name}
            onChange={(e) => setForm({ ...form, author_name: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Portfolio URL
          </label>
          <input
            type="url"
            required
            value={form.portfolio_url}
            onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
          />
        </div>
      </div>

      <div>
        <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          GitHub URL
        </label>
        <input
          type="url"
          required
          value={form.github_url}
          onChange={(e) => setForm({ ...form, github_url: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
        />
      </div>

      <div>
        <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          Author Tagline
        </label>
        <input
          type="text"
          value={form.author_tagline}
          onChange={(e) => setForm({ ...form, author_tagline: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </div>

      <div>
        <label className="block font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
          About Page Bio
        </label>
        <textarea
          rows={5}
          value={form.author_bio}
          onChange={(e) => setForm({ ...form, author_bio: e.target.value })}
          className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-[family-name:var(--font-bengali)] text-sm text-[var(--text-primary)]"
        />
      </div>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
        <input
          type="checkbox"
          checked={form.auto_publish_enabled}
          onChange={(e) =>
            setForm({ ...form, auto_publish_enabled: e.target.checked })
          }
          className="h-4 w-4 accent-[var(--accent)]"
        />
        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Automatic Publishing
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Automatically publish validated LaTeX builds triggered by Overleaf → GitHub pushes.
          </p>
        </div>
      </label>

      {status ? (
        <p
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            status.type === "ok"
              ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]"
              : "border-[var(--error)]/40 bg-[var(--error)]/10 text-[var(--error)]"
          }`}
        >
          {status.text}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-on-fill)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        <Save className="h-3.5 w-3.5" />
        {saving ? "Saving..." : "Save Settings"}
      </button>
    </form>
  );
}
