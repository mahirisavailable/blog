import { AdminShell } from "@/components/dashboard/AdminShell";
import { requireAdmin } from "@/lib/auth/admin";
import { getSiteSettings } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [admin, settings] = await Promise.all([requireAdmin(), getSiteSettings()]);

  return (
    <AdminShell adminEmail={admin.email} wordmark={settings.wordmark}>
      {children}
    </AdminShell>
  );
}
