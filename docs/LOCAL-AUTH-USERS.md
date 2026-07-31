# Usuários Auth do Supabase local

Este guia vale **somente** para o stack local (`http://127.0.0.1:54321`).
Não use no projeto remoto e não faça reset remoto.

## Causa comum após `db reset`

O `seed.sql` popula catálogo DEMO, mas **não** cria `auth.users`.
Depois do reset, o banco local fica sem contas. O e-mail admin do remoto
não existe no Auth local até ser recriado.

Além disso, se `NEXT_PUBLIC_SUPABASE_URL` no `.env.local` apontar para o
projeto remoto, o Next.js autentica no remoto enquanto o Postgres local
está vazio — ou o contrário. Para testar admin no localhost, a URL e a
anon key do app devem apontar para o Supabase local.

## Contas locais

| Papel  | E-mail (padrão)            | Env de senha            |
|--------|----------------------------|-------------------------|
| admin  | `TEST_ADMIN_EMAIL` (ex.: demo@exemplo.local) | `TEST_ADMIN_PASSWORD` |
| editor | `TEST_EDITOR_EMAIL` ou `editor@piaui.local` | `TEST_EDITOR_PASSWORD` (ou reutiliza a senha admin local) |
| user   | `TEST_USER_EMAIL`          | `TEST_USER_PASSWORD`    |

As senhas ficam só no `.env.local` / sessão do terminal. Nunca no Git.

## Recriar após reset

```powershell
cd site
npx supabase start
npx supabase db reset

# Garanta que o Next usa o Supabase LOCAL:
# NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
# NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key de `npx supabase status`>

npm run auth:setup-local
```

O script:

- recusa qualquer URL que não seja localhost/127.0.0.1;
- cria ou atualiza os três usuários com e-mail confirmado;
- define `profiles.role` = admin | editor | user;
- valida login e `can_manage_catalog()` para cada papel;
- não imprime senhas nem service role.

## Validação esperada

- admin → `/admin` permitido (`is_admin` / `can_manage_catalog`);
- editor → catálogo administrativo permitido (`can_manage_catalog`, sem gestão de usuários);
- usuário comum → acesso negado em `/admin`;
- anônimo → redirecionado ao login.

`requireCatalogManager()`, RLS e `can_manage_catalog()` não são enfraquecidos.
