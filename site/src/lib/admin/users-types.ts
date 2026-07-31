import type { Database } from "@/types/database";

export type AdminUserRole = Database["public"]["Enums"]["user_role"];

export type AdminUserRow = {
  id: string;
  email: string | null;
  role: AdminUserRole;
  created_at: string;
  updated_at: string;
};

export const ADMIN_USER_ROLE_LABELS: Record<AdminUserRole, string> = {
  user: "Sem acesso ao painel",
  editor: "Editor (catálogo)",
  admin: "Administrador",
};
