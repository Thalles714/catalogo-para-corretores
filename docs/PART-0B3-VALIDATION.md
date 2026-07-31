# Validação local Supabase — Parte 0B.3

**Data:** 2026-07-18  
**Commit base auditado:** `adc90ca`  
**Docker neste workstation:** **indisponível** (`docker` não encontrado; sem Docker Desktop).

Por isso: **nenhum** `supabase start`, `db reset`, geração de tipos a partir do banco vivo, criação de usuários Auth, teste RLS/Storage/login com sessão real foi executado. Não inventamos resultados.

---

## Mapa de implementação (auditoria)

| Responsabilidade | Arquivo |
|------------------|---------|
| Cliente server | `src/lib/supabase/server.ts` |
| Cliente browser | `src/lib/supabase/client.ts` |
| Refresh sessão / proxy | `src/lib/supabase/middleware.ts` + `src/proxy.ts` |
| Login / logout | `src/app/login/actions.ts` |
| `requireAdmin()` | `src/lib/auth/index.ts` |
| `is_admin()` SQL | `supabase/migrations/20260718120100_profiles_and_admin.sql` |
| RLS | `…20300_rls_policies.sql` |
| Storage | `…20400_storage.sql` |

---

## Auditoria `requireAdmin()` — resultado

| Verificação | Resultado |
|-------------|-----------|
| Não usa `getSession()` como authz | **OK** — nenhum uso de `getSession()` no `src/` |
| Identidade via `getUser()` / `getClaims()` | **OK** — `getValidatedAuthUser()` |
| Role não vem de form/query/cookie próprio | **OK** — só `rpc('is_admin')` → `auth.uid()` |
| Proxy só otimista | **OK** |
| Server Actions admin chamam `requireAdmin` | **OK** — `adminPingAction`; CRUD ainda inexistente |

Correção 0B.3: reforço de `getValidatedAuthUser()` (getUser + fallback getClaims) e comentários anti-`getSession`.

---

## Auditoria `is_admin()` — resultado

| Verificação | Resultado |
|-------------|-----------|
| Sem parâmetro de user id | **OK** |
| Usa `auth.uid()` | **OK** |
| `SET search_path = public` | **OK** |
| `SECURITY DEFINER` necessário para ler `profiles` sob RLS | **OK** (sem recursão: função não consulta via policy que chama a si mesma de forma circular problemática — lê tabela direto como owner) |
| `REVOKE ALL … FROM PUBLIC`; `GRANT EXECUTE` a anon/authenticated | **OK** + hardening `…20500_function_grants_hardening.sql` |
| Self-promote bloqueado | **OK** — sem policy UPDATE em `profiles` |

---

## Comandos para executar quando Docker existir

```bash
cd site
npm install
npx supabase start
npx supabase db reset          # rodar 2x para reprodutibilidade
npx supabase db reset
npx supabase gen types typescript --local > src/types/database.ts
npm run test:filters
npm run lint && npm run typecheck && npm run build
# Depois: criar users via Auth admin API local + promover admin (ver ADMIN-BOOTSTRAP)
# Aplicar supabase/tests/rls_policy_tests.sql e status_and_integrity_tests.sql
```

Usuários de teste: criar **somente** no Auth local; senhas via env temporária; **não** versionar; promover só o admin com SQL.

---

## Matriz RLS / Storage / Login

Todos os itens das seções 8–12 do brief 0B.3: **NÃO EXECUTADOS** — motivo: Docker ausente.

Harness preparado:

- `supabase/tests/rls_policy_tests.sql`
- `supabase/tests/status_and_integrity_tests.sql`
- `scripts/assert-public-filters.mts` (filtros de app — executável sem Docker)
- `/internal/storage-proof` + `lib/storage/signed-url.ts`

---

## Estratégia URL assinada

- Bucket privado `listing-images`
- `createSignedUrl` server-side (`lib/storage/signed-url.ts`)
- **Proibido** `getPublicUrl()` neste bucket
- TTL curto (ex.: 60–120s na prova)
- Não cachear URL assinada em CDN compartilhado; regenerar sob demanda
- Draft/archived: RLS impede SELECT anônimo; helper retorna `not_public` / `not_found`

Alternativa futura (se performance/SEO exigir): CDN com path UUID + bucket semi-público — **aguardar decisão**; não alterar agora.
