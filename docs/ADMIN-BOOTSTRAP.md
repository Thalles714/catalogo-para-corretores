# Bootstrap do primeiro administrador (Supabase)

**Atualizado:** 2026-07-26 · Bloco 7

Projeto remoto `piaui-catalogo-dev` com migrations + seed demo. Sign-ups públicos desativados. O **primeiro** admin ainda nasce fora do app (SQL / script). Depois disso, papéis e novos acessos vão por `/admin/usuarios`.

**Antes de novos usuários:** manter sign-ups públicos desabilitados no Dashboard.

---

## Princípios

1. Sem cadastro público (Auth → disable sign-ups).
2. **Primeiro** administrador: Dashboard Auth + SQL/`admin:promote`, ou `npm run admin:create` (terminal + service role).
3. **Demais** acessos: painel `/admin/usuarios` (só admin) — cria conta + define Editor/Administrador.
4. Mudança de papel no app usa RPC `admin_set_profile_role` (`can_manage_users()`); **não** há policy de UPDATE em `profiles` para o client.
5. Trigger `handle_new_user` cria `profiles.role = 'user'` — **nunca** `admin` por padrão.
6. `SUPABASE_SERVICE_ROLE_KEY` só no servidor (criar usuário Auth); nunca em Client Components.

---

## Primeiro admin (SQL Editor) — quando ainda não existe nenhum

1. Dashboard → **Authentication** → **Users** → criar usuário (e-mail/senha).
2. Copie o **User UID**.
3. SQL Editor:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE id = '<ADMIN_USER_UUID>';

SELECT id, email, role
FROM public.profiles
WHERE role = 'admin';
```

Alternativa local/remota controlada: `npm run admin:create` / `admin:promote` (ver `site/scripts/create-admin.mjs`).

---

## Dia a dia (Bloco 7)

1. Entre como administrador → **Usuários**.
2. **Novo acesso:** e-mail + senha temporária + papel (Editor ou Administrador).
3. Na lista: altere papel e **Salvar**. “Sem acesso ao painel” = `user`.
4. O app **bloqueia** remover o último administrador.
5. Editor vê catálogo; não vê Destaques, Contato nem Usuários.

Scripts `admin:*` continuam como saída de emergência (sem UI).

---

## App

- Login: `/login` · Logout: `logoutAction`
- Shell `/admin`: `requireCatalogManager()` (admin + editor)
- Contato / Destaques / Usuários: `requireAdmin()` / `adminOnly` na nav
