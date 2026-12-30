import { IntegrationsManager } from "@/components/dashboard/IntegrationsManager";
import { getAdminPosts, getSourceRepositories } from "@/lib/data/queries";
import { DEFAULT_SITE_SETTINGS } from "@/lib/utils/env";

export default async function AdminIntegrationsPage() {
  const [repositories, posts] = await Promise.all([
    getSourceRepositories(),
    getAdminPosts({ status: "all" }),
  ]);

  const webhookUrl = `${DEFAULT_SITE_SETTINGS.siteUrl.replace(/\/+$/, "")}/api/webhooks/github`;

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
          {"/* Automation */"}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
          Overleaf &amp; GitHub Sync
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Link each Overleaf-synchronized GitHub repository to automatically compile PDFs, convert LaTeX to KaTeX HTML, and publish validated updates.
        </p>
      </header>

      <IntegrationsManager
        repositories={repositories}
        posts={posts}
        webhookUrl={webhookUrl}
      />
    </div>
  );
}
