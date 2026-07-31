# Setup Supabase

**Atualizado:** 2026-07-18 · Parte **0B.4**

**Estado:** projeto remoto `piaui-catalogo-dev` (sa-east-1) **Healthy**; **6 migrations aplicadas** (Local = Remote); app com URL + publishable/anon em `site/.env.local` (gitignored). Seed demo **aplicado** no `*-dev`. Docker local ainda ausente.

Detalhe da aplicação remota: **`docs/PART-0B4-REMOTE.md`**.  
Auditoria 0B.3: **`docs/PART-0B3-VALIDATION.md`**.

## Pacotes oficiais

| Pacote | Finalidade | Client / Server |
|--------|------------|-----------------|
| `@supabase/supabase-js` | SDK Auth/DB/Storage | Ambos (via factories) |
| `@supabase/ssr` | Cookies de sessão SSR (getAll/setAll) | Server + browser helpers |

Fontes: [SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [npm `@supabase/ssr`](https://www.npmjs.com/package/@supabase/ssr).

## Passos (status)

1. ~~Criar projeto Supabase~~ — feito (`piaui-catalogo-dev`).  
2. ~~**Desabilitar sign-ups públicos**~~ — feito (`disable_signup=true`).  
3. ~~URL + anon/publishable em `site/.env.local`~~ — feito (não versionar).  
4. ~~`supabase link` + `db push`~~ — feito; 6 migrations no Remote.  
5. (Opcional) Docker + `supabase start` / `db reset` — bloqueado sem Docker.  
6. ~~Seed demo no `*-dev`~~ — aplicado (aprovado na 0B.4).  
7. ~~Criar admin + promover~~ — feito (`docs/ADMIN-BOOTSTRAP.md`).  
8. ~~Matriz RLS/Auth/Storage remota~~ — `npm run test:remote-matrix` (28/28). Gates app: `test:app-gate` / `test:app-auth-gate`.

## Arquivos da app

- `src/lib/supabase/client.ts` — browser  
- `src/lib/supabase/server.ts` — server  
- `src/lib/supabase/middleware.ts` — refresh de sessão  
- `src/proxy.ts` — redirect otimista `/admin` ↔ `/login`  
- `src/lib/auth/` — `requireAdmin()`, `getUser()`  

## Migrações (ordem) — aplicadas no remoto

1. `20260718120000_extensions_and_enums.sql`  
2. `20260718120100_profiles_and_admin.sql`  
3. `20260718120200_catalog_tables.sql`  
4. `20260718120300_rls_policies.sql`  
5. `20260718120400_storage.sql`  
6. `20260718120500_function_grants_hardening.sql`  

Inspeção SQL opcional: `site/supabase/scripts/inspect-remote-schema.sql`.

## Setup local (quando Docker existir)

```bash
cd site
npm install
npx supabase start
npx supabase db reset
npx supabase gen types typescript --local > src/types/database.ts
```

## Não fazer

- Commitar `.env.local`  
- Usar `service_role` no browser  
- Rodar seed em produção / sem aprovação no `*-dev`  
- Afirmar Parte 0B concluída sem admin + sign-ups fechados + smoke login
