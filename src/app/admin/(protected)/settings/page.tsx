import { SettingsForm } from "@/components/dashboard/SettingsForm";
import { getSiteSettings } from "@/lib/data/queries";

export default async function AdminSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
          {"/* Configuration */"}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
          Publication Settings
        </h1>
      </header>
      <SettingsForm settings={settings} />
    </div>
  );
}
