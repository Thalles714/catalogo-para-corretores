import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { AdminUserRow } from "@/lib/admin/users-types";

export type { AdminUserRole, AdminUserRow } from "@/lib/admin/users-types";
export { ADMIN_USER_ROLE_LABELS } from "@/lib/admin/users-types";

export async function listAdminUsers(): Promise<AdminUserRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, role, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error || !data) {
    if (process.env.NODE_ENV === "development") {
      console.error("[admin-users]", error?.message);
    }
    return [];
  }

  return data as AdminUserRow[];
}
