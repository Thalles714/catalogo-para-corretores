# Visão das etapas do projeto (organização)

**Atualizado:** 2026-07-26 — **Parte 5.2 Feito** (Blocos 1–8). **Prep fechamento feito** (QA + rascunhos aceite/manual + sitemap/robots/dataLayer + checklist segurança). **Próximo comercial:** demo (`DEMO-COMERCIAL-CHECKLIST.md`). **Próximo de produto após fechamento:** oficial Parte 5 — ver `docs/SENIOR-PLAYBOOK.md`.

> **Passe de refinagem visual (fora das etapas) — concluído em 2026-07-24.** Entregou: cards públicos com moldura 4/3 e informação fora (título → preço → localização → até 2 fatos), sem botões na grade; CRECI só no detalhe/rodapé; `FeaturedListingCard` com a mesma anatomia em escala maior; lista alinhada sem caixa; topbar pública sem linha/sombra inferior (funde com o fundo ao rolar); topbar do admin sem filete; e **remoção das duas seções dedicadas de destaque da Home** (“Fazendas e sítios em destaque” e “Máquinas em destaque”), agora cobertas pelos 2 banners do hero.  
> **Passe paralelo (mídia admin) — 2026-07-26:** miniaturas da lista admin assinam com `asCatalogManager` (rascunho/arquivado mostram foto); upload/remover/capa/reordenar liberados em arquivado (UI + RPCs), mantendo bloqueio da última foto em **publicado**; Valtra + Case republicados — 5 exemplos `exemplo-*` publicados com 1 foto cada. Migration `20260726180000_allow_archived_listing_media_ops.sql`.  
> Sequência do playbook: **Parte 5.2 Feito → prep fechamento feito → demo comercial → (após close) oficial Parte 5**.

**Base:** `docs/PROJECT-PLAN.md`, docs `PART-*`, e commits locais em `master`.

## Como ler

1. Há **duas numerações**: a do `PROJECT-PLAN` (oficial) e a usada na conversa/docs recentes (usuário). Onde divergem, a coluna **Notas** deixa explícito.
2. Status honestos: **feito** = evidência em doc + commit; **em andamento** = plano/parcial; **próximo** = próximo passo acordado; **pendente** = no roadmap, ainda não iniciado.
3. Depois da Parte 5.2, o plano oficial ainda prevê LPs, SEO/GTM e fechamento — **sem renumeração documentada** para o esquema do usuário.

---

## Legenda de nomenclatura

| Nome do usuário (trabalho atual) | Nome oficial (`PROJECT-PLAN`) | Observação |
|----------------------------------|-------------------------------|------------|
| Parte 4 — Redesign catálogo público | *(fora do roadmap oficial)* | Inserida entre detalhe e admin; **oficial Parte 4 permanece CRUD/upload** |
| Parte 5.1 — Fundação admin | *(fatia da oficial 4)* | Leitura protegida; sem escrita |
| Parte 5.2 — Ops admin (Blocos 1–8) | **≈ Oficial Parte 4** (CRUD + upload + ops) | Bloco 4 = mídia/upload |
| *(ainda sem nome de usuário)* | Oficial Parte 5 — LPs + eventos | Pendente; não renomeada nos docs |
| *(ainda sem nome de usuário)* | Oficial Parte 6 — SEO técnico, GTM, perf. | Pendente |
| *(ainda sem nome de usuário)* | Oficial Parte 7 — Segurança, QA, deploy, manual | Pendente |

---

## Tabela mestra — do início ao fim

| Etapa | Nome | Escopo resumido | Status | Notas (nomenclatura) | Entregáveis-chave |
|-------|------|-----------------|--------|----------------------|-------------------|
| 0A | Auditoria e planejamento | Inventário da pasta, stack, riscos, roadmap | Feito | Oficial = usuário | `PROJECT-PLAN.md`, `ARCHITECTURE.md`, planos de segurança/storage |
| 0B | Base Next.js + Supabase | App Router, migrações, authz/RLS, estrutura | Feito | Oficial = usuário · subpartes 0B.3 / 0B.4 | App em `site/`, foundation DB, validação remota documentada |
| 1 | Design system | Tokens, UI base, `/design-system` | Feito | Oficial = usuário | Componentes `ui/`, tokens, rota de revisão |
| 2 | Home + catálogos públicos | `/`, `/maquinas`, `/fazendas-sitios`, filtros URL | Feito | Oficial = usuário · refinamentos 2.1–2.4 | Listagens, funil, hero editorial, SEO básico de catálogo |
| 3 | Detalhe + SEO + JSON-LD | Páginas de anúncio, galeria, WhatsApp, 404 draft/archived | Feito | Oficial = usuário | Rotas de detalhe, JSON-LD, estados comerciais |
| **4 (usuário)** | Redesign catálogo-first | Chrome, tipografia, busca, home merchandising, hero | Feito | **≠ Oficial 4** · doc: `PART-4-CATALOG-REDESIGN.md` | Topbar/busca, Inter, hero catalog-first |
| **4 (oficial)** | Admin CRUD + upload | Painel leigo: CRUD, mídia, publicar | Em andamento (via 5.2) | **Trabalho real = Parte 5.2** · fatia mídia (**Bloco 4**) **Feito**; **Bloco 5 Feito**; restam Blocos 6–8 | Ver tabela dos Blocos abaixo |
| **5.1 (usuário)** | Fundação do painel admin | Rotas `/admin` protegidas, leitura, shell | Feito | Fatia pré-CRUD da oficial 4 · `PART-5-ADMIN-FOUNDATION.md` | Dashboard, tabelas, filtros, acesso negado |
| **5.2 (usuário)** | Operação admin em blocos | Schema → CRUD → mídia → contato → hero → users → concorrência | Em andamento | **≈ Oficial Parte 4** | Blocos 1–8 (detalhe abaixo) |
| **5 (oficial)** | LPs + camada de eventos | Landing pages Ads/Instagram + eventos | Pendente | Ainda sem equivalente “Parte X” do usuário | LPs, eventos sem prova social inventada |
| **6 (oficial)** | SEO técnico, GTM, performance | Sitemap, GTM único, auditoria | Parcial (prep) | `sitemap.ts`/`robots.ts` + `lib/tracking` sem GTM | GTM + Lighthouse na oficial |
| **7 (oficial)** | Segurança, QA, deploy, manual | Hardening, aceite, Vercel, manual do cliente | Parcial (prep) | Rascunhos + checklist prep; falta deploy/CSP | Matriz/manual finais, Vercel |

---

## Parte 5.2 — Blocos 1–8 (detalhe)

Fonte da lista: `PART-5-2-BLOCK-2-SCHEMA.md` (§ pendências 3–8) + docs de Block 1/3/4.0.

| Etapa | Nome | Escopo resumido | Status | Notas | Entregáveis-chave |
|-------|------|-----------------|--------|-------|-------------------|
| 5.2 · Bloco 1 | UI operacional de leitura | Refino admin sem escrita | Feito | Fechado em `PART-5-ADMIN-FOUNDATION.md` · commit `c227b38` | Shell, modal “Novo”, prévia hero bloqueada |
| 5.2 · Bloco 2 | Schema, migrations, RLS | Ciclo de vida, hero/contato/activity, hardening | Feito | `PART-5-2-BLOCK-2-SCHEMA.md` · `b103eaa` · escrita Storage removida de propósito | Migrations Block 2, testes RLS locais |
| 5.2 · Bloco 3 | CRUD administrativo | Forms, RPCs save, ciclo de vida, lote, duplicar | Feito | `PART-5-2-BLOCK-3-CRUD.md` · `a0c898b` · foto **não** bloqueia publish ainda | Server Actions, autosave draft, testes CRUD |
| 5.2 · Bloco 4 · Fase 4.0 | Plano técnico de mídia | Contrato upload, segurança, fases 4.1–4.6 | Feito (plano) | `PART-5-2-BLOCK-4-PHASE-4-0-TECHNICAL-PLAN.md` · **sem código de upload** | Plano + matriz de testes/riscos |
| 5.2 · Bloco 4 · **4.1** | Invariantes e auth de mídia | SQL Storage write mínimo, helper `listing_has_valid_photo` | **Feito** | `PART-5-2-BLOCK-4-PHASE-4-1-MEDIA-INVARIANTS.md` · publish gate **não** ativado (fica 4.6) | Migration `20260721150000` + testes DB |
| 5.2 · Bloco 4 · **4.2** | Validação de arquivo | MIME/magic bytes, contrato server-side | **Feito** | `PART-5-2-BLOCK-4-PHASE-4-2-IMAGE-VALIDATION.md` · sem UI/Storage write | Libs + `test:image-validation` |
| 5.2 · Bloco 4 · **4.3** | Upload + compensação | Escrita Storage, rollback | **Feito** | `PART-5-2-BLOCK-4-PHASE-4-3-UPLOAD-COMPENSATION.md` · sem UI galeria | Action + RPC append + testes |
| 5.2 · Bloco 4 · **4.4** | Capa, ordem, galeria admin | UI galeria, cover, reorder | **Feito** | `PART-5-2-BLOCK-4-PHASE-4-4-MEDIA-GALLERY.md` · sem delete; limite 15 fotos | `listing-media-manager` + RPCs capa/reorder |
| 5.2 · Bloco 4 · **4.5** | Exclusão segura | Delete + reconciliação órfãos | **Feito** | `PART-5-2-BLOCK-4-PHASE-4-5-SAFE-DELETE-RECONCILIATION.md` · Strategy C; A1/A2 | prepare/finalize + reconcile local |
| 5.2 · Bloco 4 · **4.6** | Gate de publicação | Publicar exige foto; regressão 2/3 | **Feito** | `PART-5-2-BLOCK-4-PHASE-4-6-PUBLICATION-MEDIA-GATE.md` · commit local de fechamento; **Bloco 4 Feito** | SQL gate + RPC + UI Revisar |
| 5.2 · Bloco 5 | Contato padrão/override + Destaques independentes | Contato herdado/override; 2 banners promocionais próprios | **Feito** | Validado com login admin em 2026-07-24 (§Q do doc): contato (5 cenários), banners (campos, 2 destinos de CTA, gate de slot completo, remover imagem, persistência após rebuild) e isolamento do catálogo | `/admin/contato`, `/admin/destaques`, `home-hero-map.ts`, `test:home-highlights`, `test:contact`, `test:db-contact` |
| 5.2 · Bloco 6 | Ops dos Destaques: ordem, agenda e auditoria | O que **não** entrou no Bloco 5 (ver escopo abaixo) | **Feito** | B6.1–B6.5 · `SENIOR-PLAYBOOK.md` · `test:home-highlight-upload-ui` | Trocar os dois; auditoria/histórico; vigência; alt text; cobertura upload FormData |
| 5.2 · Bloco 7 | Usuários / convites | Gestão admin, `can_manage_users()` | **Feito** | `/admin/usuarios` · `admin_set_profile_role` · `test:db-users` | Lista + criar acesso + papéis; bloqueio último admin |
| 5.2 · Bloco 8 | Concorrência / UX conflito | Consolidar `version`, resolução de conflito | **Feito** | Aviso + recarregar · mídia bump `listings.version` · `test:admin-crud` | UX unificada CRUD + mídia |

---

## Bloco 6 reescopado (após o Bloco 5)

O escopo antigo — “Hero admin (2 slots): seleção segura e ordem do hero” — foi **em grande parte entregue pelo Bloco 5**, quando os Destaques passaram a ser 2 banners promocionais independentes com UI própria em `/admin/destaques`.

**Já entregue (não replanejar):** os 2 slots fixos e persistentes; campos próprios (chamada, título, complemento, preço textual); os 3 layouts; imagem exclusiva no bucket `home-highlights` com validação server-side; CTA opcional com destino URL livre ou WhatsApp da empresa; regra de slot completo (ativo + título + imagem) com placeholder que não vaza rascunho; isolamento total do catálogo.

**O que resta no Bloco 6:**

| Item | Por que ficou de fora do Bloco 5 |
|---|---|
| Reordenar qual banner é a primeira face | **Feito (B6.1)** — Home abre no slot 1; “Trocar os dois” move o conteúdo (com paths `{slot}/…`) |
| Janela de vigência (agendar início/fim de um destaque) | **Feito (B6.4)** — `starts_at`/`ends_at`; Home só no ar dentro da janela; admin mostra Agendado/No ar/Expirado |
| Auditoria em `admin_activity` para alterações de destaque | **Feito (B6.2)** — `hero_slot_updated` via `recordHeroSlotActivity`; histórico recente em `/admin/destaques` |
| Cobertura automatizada do upload de imagem do destaque pela UI | **Feito (B6.5)** — `uploadHomeHighlightImageFromFormData` + `npm run test:home-highlight-upload-ui` + teste M |
| Texto alternativo da imagem editável no admin | **Feito (B6.3)** — campo no form de cada slot; `saveHeroBannerAction` + activity `update_alt_text`; upload sem alt preserva o valor |

---

## Lacunas / pontos pouco documentados

- Renumeração oficial das Partes **5–7** após a inserção da “Parte 4 redesign” e “5.1/5.2” — **não há doc de mapeamento canônico**; use a legenda acima.
- Escopo detalhado de implementação das **oficiais 5–7** (só roadmap de alto nível no `PROJECT-PLAN`).
- Alguns docs antigos (`PART-3`, `PART-2-4`) ainda dizem “sem commit”; o histórico git posterior **supera** esses status — confiar nos commits + docs 5.x mais recentes.
- Bloco 8 vs autosave já presente no Bloco 3: fronteira fina; o plano 4.0 menciona possível consolidação de `version` com mídia.
- Migrations Block 2/3: evidência de testes locais no plano 4.0; aplicação remota contínua / Docker em todas as estações não está uniformemente documentada.
