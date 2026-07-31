import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminAccessDenied } from "@/components/admin/admin-access-denied";
import { AdminShell } from "@/components/admin/admin-shell";
import { isCurrentUserAdmin, requireCatalogManager } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const gate = await requireCatalogManager();

  if (!gate.ok) {
    if (gate.reason === "unauthenticated" || gate.reason === "unconfigured") {
      redirect("/login?next=/admin");
    }

    return <AdminAccessDenied />;
  }

  const canManageContact = await isCurrentUserAdmin();

  return (
    <AdminShell email={gate.user.email} canManageContact={canManageContact}>
      {children}
    </AdminShell>
  );
}
