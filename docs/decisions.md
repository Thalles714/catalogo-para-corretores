# Decisões técnicas

Registro vivo. Cada entrada: decisão, contexto, alternativas, fonte e data.

---

## D-001 — Stack contratada v3 sobre o legado PHP

- **Data:** 2026-07-18  
- **Decisão:** Implementar o produto em **Next.js App Router + TypeScript + Tailwind + Supabase + Vercel**, conforme prompt v3.  
- **Contexto:** `site/` já contém um catálogo PHP+MySQL/SQLite voltado a Hostgator, só de máquinas.  
- **Alternativas:** Continuar PHP na Hostgator (plano legado em `site/docs/PLANO-DO-PROJETO.md`); híbrido.  
- **Por quê:** Stack explicitamente contratada na v3; dual catalog, RLS, Auth SSR e deploy Vercel.  
- **Preservação:** Mover legado para `legacy/php-hostgator/` antes do `create-next-app` em `site/`.  
- **Fonte:** `prompts-cursor-piaui-tratores-v3-melhorado.md`

---

## D-002 — Não recriar por cima do PHP

- **Data:** 2026-07-18  
- **Decisão:** Não executar `create-next-app` sobre arquivos PHP existentes; não misturar runtimes na mesma árvore sem migração explícita.  
- **Fonte:** Regra “inspeção antes de alterar” do prompt global v3.

---

## D-003 — Separar publication_status e commercial_status

- **Data:** 2026-07-18  
- **Decisão:** Dois eixos de status (draft/published/archived vs available/reserved/sold).  
- **Por quê:** Permite item vendido ainda acessível por URL; draft nunca público; reserved visível com badge.  
- **Fonte:** Prompt v3 — modelo de dados esperado.

---

## D-004 — Preço em centavos (bigint)

- **Data:** 2026-07-18  
- **Decisão:** `price_cents bigint NULL`; sem ponto flutuante.  
- **Alternativa rejeitada:** `DECIMAL`/`float` no app layer sem centavos.  
- **Fonte:** Prompt v3; boas práticas monetárias.

---

## D-005 — Filtros em colunas tipadas, não JSONB

- **Data:** 2026-07-18  
- **Decisão:** JSONB só para specs/features não essenciais a filtro/SEO/ordenação.  
- **Contexto:** Material do curso (NoCode Folio) usa JSONB polimórfico — adequado a blocos, **não** a catálogo filtrável.  
- **Fonte:** Prompt v3; contraste com `materiais-cursor-curso-gratuito/prd.md`

---

## D-006 — Admin via profiles.role + is_admin() + RLS

- **Data:** 2026-07-18  
- **Decisão:** RBAC explícito; proibir “authenticated pode escrever”.  
- **Camadas:** Proxy (UX) → Server Action `requireAdmin` → RLS `is_admin()`.  
- **Alternativa:** claim `app_metadata.role` (também válida se escrita só via service role).  
- **Fonte:** Prompt v3; princípios Zero Trust do `security.md` do curso.

---

## D-007 — Supabase SSR com @supabase/ssr e proxy.ts

- **Data:** 2026-07-18  
- **Decisão:** Clientes browser/server via `@supabase/ssr`; refresh de sessão em `proxy.ts` no Next.js 16+.  
- **Fontes (consultadas 2026-07-18):**  
  - https://supabase.com/docs/guides/auth/server-side/creating-a-client  
  - https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs  
  - https://nextjs.org/docs/messages/middleware-to-proxy  
  - Pacote `@supabase/ssr` no npm (substitui auth-helpers)

---

## D-008 — Identidade visual: metodologia do café, cores da logo

- **Data:** 2026-07-18  
- **Decisão:** Usar estrutura de tokens de `design-tokens.css` / `design-system.html`; **não** copiar paleta creme/terracota do café. Derivar verde + laranja das logos em `logo/`.  
- **Fonte:** Prompt v3 Parte 1; inspeção visual `logo1.PNG` / `logo2.PNG`.

---

## D-009 — CRECI provisório

- **Data:** 2026-07-18  
- **Decisão:** Exibir apenas `CRECI 0000/UF — Demonstração` até confirmação CRECI-PI/COFECI (nome, PF/PJ, formato).  
- **Fonte:** Prompt v3.

---

## D-010 — Caminhos de design na raiz

- **Data:** 2026-07-18  
- **Decisão:** Tratar `piaui/design-system.html` e `piaui/design-tokens.css` como referência oficial (o prompt cita `design-reference/`, pasta inexistente).  
- **Fonte:** Inspeção do filesystem em 2026-07-18.

---

## D-011 — Nomenclatura código EN / UI PT-BR

- **Data:** 2026-07-18  
- **Decisão:** Código, arquivos, SQL em inglês; interface e mensagens em português do Brasil.  
- **Nota:** Legado PHP usava PT no schema; não seguir no modelo novo.  
- **Fonte:** Prompt global v3.

---

## D-012 — Tracking via GTM único (Parte 6)

- **Data:** 2026-07-18  
- **Decisão:** App só injeta GTM + dataLayer; GA4/Ads/Meta no painel GTM; sem IDs inventados.  
- **Fonte:** Prompt v3 Partes 5–6.

---

## D-013 — Git ainda não inicializado na raiz

- **Data:** 2026-07-18  
- **Decisão/pendência:** Recomendar `git init` + commit de checkpoint **antes** da Parte 0B (incluindo mover legado). Não executado na 0A (escopo só docs).  
- **Fonte:** Checklist do prompt v3.

---

## D-014 — Inventário legado e migração (0A.1)

- **Data:** 2026-07-18  
- **Decisão:** Documentar o PHP em `LEGACY-MIGRATION.md`. Estado local: 6 produtos demo, 15 imagens `asset:` SVG, 0 uploads reais, 1 admin SQLite.  
- **Migração para produção:** **recadastro manual** (ou seed só local); ETL automático só se surgir MySQL Hostgator com dados reais.  
- **Depende de humano:** confirmar se existe banco remoto Hostgator além do SQLite.  
- **Fonte:** Inspeção filesystem + SQLite em 2026-07-18.

---

## D-015 — Primeiro admin só via Dashboard + SQL

- **Data:** 2026-07-18  
- **Decisão:** Usuário criado manualmente no Supabase Auth; `profiles.role = 'admin'` via SQL/service role; sign-up público off; sem promote client-side.  
- **Doc:** `ADMIN-BOOTSTRAP.md`  
- **Depende de humano:** projeto Supabase + e-mail do admin + execução do SQL.  
- **Não feito:** nenhum usuário remoto criado (sem acesso confirmado).

---

## D-016 — Matriz publication × commercial

- **Data:** 2026-07-18  
- **Decisão:** Norma em `STATUS-BEHAVIOR.md`. Vendidos: fora da listagem/sitemap, URL ok se published (`noindex`). Archived/draft: 404. Catálogo padrão: available + reserved.  
- **Fonte:** Prompt v3 + fechamento 0A.1.

---

## D-017 — Storage listing-images

- **Data:** 2026-07-18  
- **Decisão:** Políticas em `STORAGE-PLAN.md` — leitura pública só published; escrita admin; 5 MB; JPEG/PNG/WebP; MIME real; path `{listing_id}/{uuid}.ext`; limpeza anti-órfãos.  
- **Depende de humano:** criar bucket remoto quando houver acesso.  
- **Parte 0B:** migrations locais primeiro.

---

## D-018 — Checkpoint documentado, não executado

- **Data:** 2026-07-18  
- **Decisão:** Procedimento em `CHECKPOINT-PROCEDURE.md` (gitignore raiz, ZIP, `git init`, commit, move → `legacy/php-hostgator/`).  
- **Status:** **Executado** no checkpoint aprovado.  
- **Nota técnica:** `git mv` falhou com Permission denied (PHP `-S localhost:8080` e/ou handle do SO); servidor PHP local encerrado; pasta movida com `Move-Item`; Git registrou renames 100%.  
- **Commits:** `chore: checkpoint sanitized legacy application`; `chore: archive PHP legacy application`.

---

## D-019 — Remotos na 0B

- **Data:** 2026-07-18  
- **Decisão:** Parte 0B prepara Next local, `.env.example` e `supabase/migrations` primeiro. Aplicar/criar recursos Supabase/Vercel/GitHub **somente** com acesso autenticado confirmado. Não afirmar criação remota sem evidência.  
- **Fonte:** Instrução explícita 0A.1.

---

## D-020 — Sem senha padrão versionada no legado

- **Data:** 2026-07-18  
- **Decisão:** Removidas senhas em texto claro de `ADMIN.md`, `install-db.php` e `e2e-admin.php`. Bootstrap/E2E usam `PIAUI_ADMIN_PASSWORD` ou argumento CLI.  
- **Fonte:** Requisito do checkpoint.

---

## D-021 — Parte 0B: scaffold Next.js em site/

- **Data:** 2026-07-18  
- **Decisão:** create-next-app em site/ com App Router, TS, Tailwind v4, ESLint, src/, alias @/*, sem git aninhado. Sem Supabase/Vercel/GitHub.  
- **Histórico de senha:** git log -S sem ocorrências — sanitização ocorreu antes do primeiro commit.  
- **Fonte:** Instrução Parte 0B.

---

## D-022 — Parte 0B.2: fundação Supabase + RLS

- **Data:** 2026-07-18  
- **Decisão:** Instalar só `@supabase/supabase-js` + `@supabase/ssr`; clients SSR; `proxy.ts` otimista; `requireAdmin()`; migrações versionadas (enums, profiles, catalog, RLS, storage); seed demo; testes RLS documentados como não executados (sem Docker).  
- **Node:** `.nvmrc` = 22; engines >=20.9; local observado 24; Vercel major a confirmar no deploy.  
- **service_role:** fora do `.env.example` / fluxo normal.  
- **Storage:** bucket privado `listing-images` com SELECT por listing published ou admin.  
- **Fontes:** supabase.com SSR docs; Next.js middleware→proxy; npm `@supabase/ssr@0.12.3` (consulta 2026-07-18).  
- **Não feito:** apply remoto, testes RLS reais, CRUD visual, Parte 1.

---

## D-023 — Parte 0B.3: auditoria + harness (Docker ausente)

- **Data:** 2026-07-18  
- **Decisão:** Auditoria estática de auth/`is_admin` OK; sem `getSession` como authz; harness SQL + filtros + signed URL + `supabase init`/`config.toml`; CLI `supabase@2.109.1` em devDependencies.  
- **Bloqueio:** Docker não instalado — `db reset`, tipos gerados do banco vivo, users Auth, RLS/Storage/login reais **não executados**.  
- **Doc:** `docs/PART-0B3-VALIDATION.md`.  
- **Parte 0B:** **não** marcada como concluída até execução em banco real local/remoto de teste.

---

## D-024 — Parte 0B.4: remoto `piaui-catalogo-dev` + push

- **Data:** 2026-07-18  
- **Decisão:** Usar projeto remoto de desenvolvimento `piaui-catalogo-dev` (São Paulo) como banco real de validação enquanto Docker local estiver ausente. Migrations aplicadas com `db push` (6/6 Local=Remote). Seed **não** aplicado até aprovação explícita.  
- **Validação API (anon):** tabelas catálogo/profiles respondem vazias; INSERT anon bloqueado por RLS; `is_admin()` → false; upload Storage anon bloqueado por RLS.  
- **Pendente humano:** `disable_signup` ainda false; bootstrap do 1º admin.  
- **Doc:** `docs/PART-0B4-REMOTE.md`.

---

## D-025 — Parte 0B.4: matriz remota aprovada

- **Data:** 2026-07-18  
- **Decisão:** Validar `piaui-catalogo-dev` com harness `test:remote-matrix` + smokes de gate Next (`/admin` deny/allow, logout). Seed demo permitido só no `*-dev`.  
- **Resultado:** API 28/28 pass; app gates 9/9 pass na execução registrada.  
- **Fora:** Docker local, Vercel/GitHub/domínio/tracking, CRUD de produto.

---

## D-026 — Parte 1: design system próprio

- **Data:** 2026-07-18  
- **Decisão:** Tokens CSS-first (Tailwind v4 `@theme`) com verde `#005400` e laranja `#FCA830` das logos; tipografia Syne + Figtree; componentes em `src/components/ui`; rota interna `/design-system` com `noindex`. WhatsApp só via `lib/whatsapp.ts`.  
- **Não:** Home/catálogos definitivos (Parte 2), copiar paleta café, cards genéricos no hero público.  
- **Doc:** `docs/PART-1-DESIGN-SYSTEM.md`.

---

## D-027 — `/produtos` redireciona para Home

- **Data:** 2026-07-18  
- **Decisão:** `permanentRedirect('/')` em `/produtos`. A rota era placeholder da fundação; a arquitetura definitiva usa `/maquinas` e `/fazendas-sitios`. Home é a entrada para escolher o segmento.  
- **Alternativa rejeitada:** página intermediária “escolha o catálogo” (duplicaria a seção de segmentos da Home).  
- **Por quê:** evitar conteúdo público duplicado; bookmarks antigos caem na entrada correta.  
- **Fonte:** Prompt Parte 2.

---

## D-028 — Parte 2: Home + catálogos via Server Components

- **Data:** 2026-07-18  
- **Decisão:** Consultas públicas em Server Components (`lib/listings/queries.ts`); filtros via search params normalizados; paginação `range`+count; capas com signed URL (bucket privado); vendidos/draft/archived filtrados na app layer (não na RLS). Stubs `[slug]` honestos até Parte 3.  
- **Revalidate:** 60s (`PUBLIC_LISTINGS_REVALIDATE_SEC`).  
- **Doc:** `docs/PART-2-HOME-CATALOGS.md`.

