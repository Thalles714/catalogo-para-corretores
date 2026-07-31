"use client";

import { useState, useTransition } from "react";
import {
  createPanelUserAction,
  setUserRoleAction,
} from "@/app/admin/user-actions";
import {
  ADMIN_USER_ROLE_LABELS,
  type AdminUserRole,
  type AdminUserRow,
} from "@/lib/admin/users-types";

const inputClass =
  "mt-1.5 block w-full min-h-11 rounded-sm border border-line bg-paper px-3 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";

const selectClass =
  "min-h-11 rounded-sm border border-line bg-paper px-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";

const PANEL_ROLES: AdminUserRole[] = ["editor", "admin"];
const ALL_ROLES: AdminUserRole[] = ["user", "editor", "admin"];

export function UsersManagement({
  users,
  currentUserId,
}: {
  users: AdminUserRow[];
  currentUserId: string;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  /** Overrides only — fall back to server `user.role` when unset. */
  const [draftRoles, setDraftRoles] = useState<Record<string, AdminUserRole>>(
    {},
  );

  function roleDraft(user: AdminUserRow): AdminUserRole {
    return draftRoles[user.id] ?? user.role;
  }

  function run(action: () => Promise<{ ok: boolean; message: string }>) {
    setMessage(null);
    setError(false);
    startTransition(async () => {
      const result = await action();
      setError(!result.ok);
      setMessage(result.message);
      if (result.ok) {
        setDraftRoles({});
      }
    });
  }

  return (
    <div className="space-y-8">
      <section className="rounded-sm border border-line bg-paper-elevated p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">Novo acesso</h2>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Cria a conta no Auth (cadastro público continua desligado) e define o
          papel no painel. Informe a senha temporária à pessoa por um canal
          seguro.
        </p>
        <form
          className="mt-4 grid max-w-xl gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            run(async () => {
              const result = await createPanelUserAction({
                email: String(data.get("email") ?? ""),
                password: String(data.get("password") ?? ""),
                role: String(data.get("role") ?? ""),
              });
              if (result.ok) form.reset();
              return result;
            });
          }}
        >
          <label className="block text-sm text-ink">
            <span className="font-medium text-ink-muted">E-mail</span>
            <input
              name="email"
              type="email"
              required
              autoComplete="off"
              disabled={pending}
              className={inputClass}
            />
          </label>
          <label className="block text-sm text-ink">
            <span className="font-medium text-ink-muted">Senha temporária</span>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              disabled={pending}
              className={inputClass}
            />
          </label>
          <label className="block text-sm text-ink">
            <span className="font-medium text-ink-muted">Papel</span>
            <select
              name="role"
              defaultValue="editor"
              disabled={pending}
              className={`${selectClass} mt-1.5 w-full`}
            >
              {PANEL_ROLES.map((role) => (
                <option key={role} value={role}>
                  {ADMIN_USER_ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center rounded-sm bg-ink px-4 text-sm font-medium text-paper disabled:opacity-60"
          >
            {pending ? "Criando…" : "Criar acesso"}
          </button>
        </form>
      </section>

      <section className="rounded-sm border border-line bg-paper-elevated">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h2 className="text-lg font-semibold text-ink">Quem tem acesso</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Editor cuida do catálogo. Administrador também gerencia Destaques,
            Contato e usuários. Não remova o último administrador.
          </p>
        </div>
        <ul className="divide-y divide-line">
          {users.map((user) => {
            const draft = roleDraft(user);
            const isSelf = user.id === currentUserId;
            const dirty = draft !== user.role;
            return (
              <li
                key={user.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {user.email?.trim() || "(sem e-mail)"}
                    {isSelf ? (
                      <span className="ml-2 text-xs font-normal text-ink-muted">
                        (você)
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Atual: {ADMIN_USER_ROLE_LABELS[user.role]}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${user.id}`}>
                    Papel de {user.email ?? user.id}
                  </label>
                  <select
                    id={`role-${user.id}`}
                    value={draft}
                    disabled={pending}
                    onChange={(event) => {
                      const next = event.target.value as AdminUserRole;
                      setDraftRoles((prev) => ({ ...prev, [user.id]: next }));
                    }}
                    className={selectClass}
                  >
                    {ALL_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {ADMIN_USER_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={pending || !dirty}
                    onClick={() =>
                      run(() =>
                        setUserRoleAction({ userId: user.id, role: draft }),
                      )
                    }
                    className="inline-flex min-h-11 items-center justify-center rounded-sm border border-line px-3 text-sm font-medium text-ink disabled:opacity-60"
                  >
                    Salvar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {message ? (
        <p
          role="status"
          className={
            error ? "text-sm text-danger" : "text-sm text-ink-muted"
          }
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
