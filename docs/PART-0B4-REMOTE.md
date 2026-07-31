# Parte 0B.4 — Projeto remoto Supabase

**Data:** 2026-07-18  
**Projeto:** `piaui-catalogo-dev` (South America · São Paulo)  
**Estado:** **matriz remota + gates da app concluídos** (pass sem fail na última execução).

---

## 1. Pré-checks

| Item | Status |
|------|--------|
| `.env.local` ignorado pelo Git | **aprovado** |
| Sign-ups / anonymous desativados | **aprovado** |
| Admin promovido; comum `role=user` | **aprovado** |
| Seed demo no remoto | **aprovado** |
| Produção / Vercel / GitHub / domínio / tracking | **não executado** (fora de escopo) |

Migrations: Local = Remote (6/6).

---

## 2. Matriz API (`npm run test:remote-matrix`)

**Última execução:** `pass=28 fail=0 skip=0`

### Anônimo — todos **aprovados**

| ID | Nota |
|----|------|
| listings published visíveis | n=3 |
| draft oculto | |
| categories ativas | n=4 |
| INSERT listings negado | 401 |
| `is_admin` → false | |
| storage upload negado | |
| sign published (sem binário) | 400 aceitável |
| sign draft negado/ausente | |
| machine_details published | n=1 |
| rural draft hidden | n=0 |

### Usuário comum — todos **aprovados**

| ID | Nota |
|----|------|
| login | |
| `is_admin` → false | |
| INSERT listings | 403 |
| select draft | n=0 |
| storage upload | negado |
| refresh session | 200 |
| logout | 204 |

### Administrador — todos **aprovados**

| ID | Nota |
|----|------|
| login | |
| `is_admin` → true | |
| INSERT listings | 201 + cleanup DELETE |
| select draft | n=1 |
| storage upload + delete | 200 |
| refresh session | 200 |
| logout | 204 |

### Integridade — **aprovados**

- catálogo exclui draft  
- visão anon só published  

Artefato: `site/supabase/tests/PART-0B4-MATRIX-RESULTS.json`

---

## 3. Gates Next.js (app)

Servidor: `next start -p 3000` (build OK).

### Sem autenticação — **aprovados**

| ID | Nota |
|----|------|
| `GET /admin` | 307 → `/login` |
| `GET /login` | 200 |
| `GET /` | 200 |

### Com sessão (cookies SSR, sem imprimir segredos) — **aprovados**

| ID | Nota |
|----|------|
| usuário comum → `/admin` | 200 “Acesso negado” |
| logout comum | `/admin` volta a 307 login |
| admin → `/admin` | 200 “Painel (fundação)” |
| logout admin | 307 login |

Scripts: `scripts/app-gate-smoke.mjs`, `scripts/app-auth-gate-smoke.mjs`

---

## 4. Observações de execução

- Credenciais de teste devem usar **e-mail Auth real** (com `@`), salvas em disco em `.env.local`.  
- Typo de domínio no e-mail admin (`gmsil` → `gmail`) impediu login até correção.  
- Seed: fictício, idempotente, sem users/roles — OK no `*-dev`.  
- Storage seed: só metadados de path; objeto binário ausente (sign 400 esperado).

---

## 5. Checklist 0B.4

- [x] Env ignorado + remoto linkado + migrations  
- [x] Sign-ups fechados  
- [x] Admin bootstrap  
- [x] Seed aprovado e aplicado  
- [x] Matriz anon / user / admin (RLS, Storage, refresh, logout)  
- [x] Gates `/login` `/admin` na app  
- [ ] Parte 0B “completa” no sentido de produto (CRUD/catálogos) — **não**; isso é Parte 1+  
- [ ] Docker local / `db reset` reproduzível — **não executado** (Docker ausente)

---

## 6. Não fazer

- Commitar `.env.local` / senhas / tokens  
- Expor service role  
- Configurar produção / Vercel / GitHub / domínio / tracking nesta etapa
