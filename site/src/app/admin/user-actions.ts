"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { AdminUserRole } from "@/lib/admin/users-types";

export type UserActionResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

const ROLES: AdminUserRole[] = ["user", "editor", "admin"];

function parseRole(raw: unknown): AdminUserRole | null {
  if (typeof raw !== "string") return null;
  return ROLES.includes(raw as AdminUserRole) ? (raw as AdminUserRole) : null;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function revalidateUsers() {
  revalidatePath("/admin/usuarios");
  revalidatePath("/admin");
}

type SetRoleRpc = {
  ok?: boolean;
  code?: string;
  message?: string;
  role?: string;
};

export async function setUserRoleAction(input: {
  userId: string;
  role: string;
}): Promise<UserActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      message: "Somente administradores podem alterar papéis.",
    };
  }

  const role = parseRole(input.role);
  if (!role || !input.userId) {
    return { ok: false, message: "Dados inválidos para alterar o papel." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_profile_role", {
    p_user_id: input.userId,
    p_role: role,
  });

  if (error) {
    return {
      ok: false,
      message: "Não foi possível alterar o papel. Tente de novo.",
    };
  }

  const result = data as SetRoleRpc | null;
  if (!result?.ok) {
    return {
      ok: false,
      message: result?.message ?? "Não foi possível alterar o papel.",
    };
  }

  revalidateUsers();
  return { ok: true, message: result.message ?? "Papel atualizado." };
}

/**
 * Creates an Auth user (service role, server-only) then sets the panel role
 * via admin_set_profile_role (last-admin rules still apply on later changes).
 */
export async function createPanelUserAction(input: {
  email: string;
  password: string;
  role: string;
}): Promise<UserActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      message: "Somente administradores podem criar acessos.",
    };
  }

  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const role = parseRole(input.role);

  if (!isValidEmail(email)) {
    return { ok: false, message: "Informe um e-mail válido." };
  }
  if (!password || password.length < 8) {
    return {
      ok: false,
      message: "A senha temporária deve ter pelo menos 8 caracteres.",
    };
  }
  if (!role || role === "user") {
    return {
      ok: false,
      message: "Escolha Editor ou Administrador para liberar o painel.",
    };
  }

  let service;
  try {
    service = createServiceRoleClient();
  } catch {
    return {
      ok: false,
      message:
        "Servidor sem chave de serviço. Configure SUPABASE_SERVICE_ROLE_KEY (só no servidor).",
    };
  }

  const { data: created, error: createError } =
    await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createError || !created.user) {
    const msg = createError?.message ?? "";
    if (/already|registered|exists/i.test(msg)) {
      return {
        ok: false,
        message:
          "Este e-mail já existe. Altere o papel na lista abaixo, ou use outro e-mail.",
      };
    }
    return {
      ok: false,
      message: "Não foi possível criar o usuário. Verifique o e-mail e tente de novo.",
    };
  }

  const userId = created.user.id;
  const supabase = await createClient();

  let profileReady = false;
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle();
    if (profile?.id) {
      profileReady = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  if (!profileReady) {
    return {
      ok: false,
      message:
        "Usuário criado no Auth, mas o perfil ainda não apareceu. Atualize a página e ajuste o papel na lista.",
    };
  }

  const { data, error } = await supabase.rpc("admin_set_profile_role", {
    p_user_id: userId,
    p_role: role,
  });

  if (error) {
    return {
      ok: false,
      message:
        "Usuário criado no Auth, mas o papel não foi definido. Use a lista para ajustar.",
    };
  }

  const result = data as SetRoleRpc | null;
  if (!result?.ok) {
    return {
      ok: false,
      message:
        result?.message ??
        "Usuário criado, mas o papel não foi definido. Ajuste na lista.",
    };
  }

  revalidateUsers();
  return {
    ok: true,
    message:
      role === "admin"
        ? "Administrador criado. Peça que entre com o e-mail e a senha temporária."
        : "Editor criado. Peça que entre com o e-mail e a senha temporária.",
  };
}
