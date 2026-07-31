import type { Metadata } from "next";
import { AdminAccessDenied } from "@/components/admin/admin-access-denied";
import { AdminPageInfo } from "@/components/admin/admin-shell";
import { UsersManagement } from "@/components/admin/users-management";
import { listAdminUsers } from "@/lib/admin/users";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Admin — Usuários",
};

export default async function AdminUsersPage() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return <AdminAccessDenied />;
  }

  const users = await listAdminUsers();

  return (
    <>
      <AdminPageInfo
        title="Usuários"
        description="Quem pode entrar no painel e com qual papel (editor ou administrador)."
      />
      <div className="space-y-4">
        <p className="max-w-2xl text-sm text-ink-muted">
          Cadastro público continua desligado. Use esta tela para criar acessos
          ou mudar papéis. Scripts de terminal (`admin:create` / `admin:promote`)
          seguem como saída de emergência.
        </p>
        <UsersManagement users={users} currentUserId={gate.user.id} />
      </div>
    </>
  );
}
