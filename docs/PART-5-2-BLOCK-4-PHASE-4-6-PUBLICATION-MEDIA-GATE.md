# Parte 5.2 — Bloco 4 · Fase 4.6: gate de publicação com mídia válida

**Status:** Feito (gate de publicação com mídia válida; A1 `array_append`; triage stale/ENV documentada; commit local de fechamento do Bloco 4).
**HEAD de contexto:** `6b8f7ea` (Fase 4.5 Feito).
**Migration:** `site/supabase/migrations/20260722140000_listing_publication_media_gate.sql`

## Objetivo

Garantir que um anúncio só entre (ou revalide transição) em `published` com mídia metadata válida — autoridade SQL/RPC, não só UI.

## Regra de negócio

- Draft **pode** ser salvo sem fotos.
- `draft → published` exige mídia válida.
- `published → draft|archived` segue o lifecycle do Bloco 3 (sem exigir foto).
- `archived → published` direto é bloqueado na RPC (`archived`); restaurar como draft e então publicar.
- Published legado sem foto: **reportado**, **não** despublicado automaticamente.

## Definição de mídia válida (SQL)

`listing_media_state(listing_id)` / `listing_has_valid_photo(listing_id)`:

| Checagem | Regra |
| --- | --- |
| count | `photo_count > 0` |
| capa | exatamente uma `is_cover = true` |
| paths | todos passam `listing_photo_storage_path_is_valid` (contrato 4.1) |
| posições | contíguas `0..n-1` |

**Não garante:** existência do objeto em `storage.objects` (janela residual de órfão; reconciliador 4.5).

## Decisão Storage (Opção A + check server opcional)

| Camada | Papel |
| --- | --- |
| SQL `publish_listing` | Autoridade atômica (FOR UPDATE + version + media + status + audit) |
| Server `publishListingWithMediaGate` | Opcionalmente confirma `Storage.exists` da capa **antes** da RPC |
| Trigger `enforce_listing_publish_validation` | Defesa em profundidade contra UPDATE direto |

Sem transação distribuída; sem lock Postgres durante HTTP de Storage.

## Helper / RPC

- `listing_media_state(uuid)` — diagnóstico
- `listing_has_valid_photo(uuid)` — endurecido para os invariantes acima
- `listing_publish_validation_errors` — emite `photo_required` / `media_inconsistent` + códigos de campo
- `publish_listing(p_listing_id, p_expected_version)` — publicação atômica

### Códigos de validação de campo (preservados)

| Código SQL | Significado |
| --- | --- |
| `title_required` | título vazio |
| `slug_required` | slug vazio |
| `description_required` | descrição vazia |
| `city_required` | cidade vazia |
| `price_required_or_on_request` | sem preço e sem “consulte” |
| `category_required` | máquina sem categoria |
| `machine_details_required` | máquina sem detalhe |
| `rural_property_details_required` | rural sem área > 0 |
| `photo_required` | zero fotos |
| `media_inconsistent` | fotos existem mas capa/path/posições inválidos |
| `listing_not_found` | id inexistente |

RPC soft-fail: `ok=false`, `reason='validation'` (não exception) quando mídia válida mas campos faltam.
Trigger: `check_violation` com `listing cannot be published: …` em UPDATE direto para `published`.

## Correção A1 (revisão externa)

**Problema:** `errors := errors || 'title_required'` (e análogos) faz o `||` tratar o texto como *array literal* → `22P02 malformed array literal`.
**Correção (in-place na migration não commitada):** `array_append(errors, 'code')` em todos os códigos de campo. `photo_required` / `media_inconsistent` já usavam `array_append`.
`errors` permanece inicializado como `ARRAY[]::text[]` (nunca NULL).
Não há segunda migration de patch; migrations anteriores **não** foram alteradas.

## Integração lifecycle

- `transitionListingAction(..., "publish")` → `publishListingWithMediaGate` → RPC
- Unpublish / archive / restore / commercial permanecem UPDATE + audit do Bloco 3
- `prepare_listing_photo_delete` (4.5) continua bloqueando última foto published
- Soft validation (`reason=validation`) mapeia para `VALIDATION` (não `OPERATION_FAILED` / não “malformed”)

## Bypasses fechados

| Caminho | Controle |
| --- | --- |
| UPDATE direto `publication_status=published` | Trigger + validation com foto gate |
| Client sem RPC | Sem mutação direta de status no Client |
| User / anon | `can_manage_catalog` + grants |
| Save draft RPC | Não altera `publication_status` |

## UX Revisar / Fotos

- Status de prontidão (`Pronto para publicar` / avisos)
- `Voltar para Fotos` quando não pronto
- Botão **Publicar** (disabled sem mídia/campos; loading; ≥44px)
- **Salvar alterações** permanece permitido sem fotos
- Elevação de galeria (4.4 A1) alimenta readiness
- `MEDIA_INCONSISTENT`: mensagem leiga clara (“atualizadas” / etapa Fotos) — **M3 não alterado** nesta correção

## Erros tipados

`PHOTO_REQUIRED`, `MEDIA_INCONSISTENT`, `STORAGE_OBJECT_MISSING`, `VERSION_CONFLICT`, `LISTING_ARCHIVED`, `FORBIDDEN`, `VALIDATION`, etc. — mensagens leigas, sem path/token/SQL.

### `MEDIA_CONFLICT` (reservado)

Código tipado + mensagem (“As fotos ainda estão sendo atualizadas…”) existem no mapa de erros. **Não há emissão** nesta fase (sem inventar caminho de conflito de mídia além de `VERSION_CONFLICT` / gate SQL). Documentado apenas.

## Achados adiados (não corrigidos nesta passagem)

| Id | Tema | Ação |
| --- | --- | --- |
| **M2** | Storage check antes do bump de `version` | **Documentar apenas** — Opção A mantida; janela residual metadata↔Storage permanece; sem mudar arquitetura do gate |
| **M3** | UI readiness vs mensagem server `MEDIA_INCONSISTENT` | **Não alterar** — mensagem server permanece clara |
| **MEDIA_CONFLICT** | Código reservado sem emitter | **Documentar** — não inventar emissão |

## Dados legados (local pós-seed)

| Métrica | Valor observado |
| --- | --- |
| Published total | 3 |
| Published sem foto válida | **1** — `[DEMO] Implemento fictício grade` (`demo-implemento-ficticio-grade`) |
| Ação | Nenhuma despublicação automática |
| Comportamento testado | edição title/city bloqueada; unpublish; archive + restore; republish sem foto bloqueado |

## Testes

| Suíte | Comando |
| --- | --- |
| Unit | `npm run test:listing-publication-media-gate` |
| SQL | `npm run test:db-listing-publication-media-gate` |
| Integração | `npm run test:listing-publication-media-gate-integration` |
| Concorrência | `npm run test:listing-publication-media-concurrency` |

SQL/integration incluem asserts explícitos de soft validation (`title_required` / price → `validation` / `VALIDATION`) e seed legado `demo-implemento-ficticio-grade`.

## Riscos residuais

1. Janela órfão metadata↔Storage entre check HTTP e RPC (**M2** — documentado, não fechado com TX distribuída).
2. Seed DEMO published sem foto permanece legível publicamente até saneamento administrativo.
3. Edição de campos de listing já published sem foto válida pode falhar no trigger (comportamento desejado do gate).

## Encerramento do Bloco 4

Fase 4.6 encerra o **escopo de mídia** do Bloco 4 após revisão externa, correção A1, triagem comparativa e commit local.
**Overview:** 4.1–4.6 **Feito**; **Bloco 4 Feito**.
**Próximo ponto do projeto:** Parte 5.2 · Bloco 5 — Contato padrão/override (UI + política de edição de contato) — **não iniciado**.
Bloco 5 **não** iniciado nesta fase. Sem push.

## Triagem comparativa (HEAD base `6b8f7ea`)

Nenhuma regressão causada pela Fase 4.6. Stale/ENV **não** são PASS.

| Suite | Classificação | Evidência |
| --- | --- | --- |
| `test:part4` | **STALE TEST + PREEXISTING FAILURE** | Assert procura `featured_in_hero` e `pickAdminHeroRows` ausentes no contrato atual de `home-hero.ts`; mesma falha no HEAD base; arquivos do assert **não** tocados pela 4.6. |
| `test:app-auth-gate` | **STALE TEST + PREEXISTING FAILURE** | Runner espera "Acesso negado" / "Painel Admin"; UI atual usa "Você não tem acesso ao painel" / "Catálogo Rural PI"; sessões e logout OK; mesma falha no HEAD base; **não** tocado pela 4.6. |
| `test:hero-media` | **ENVIRONMENT BLOCKED** | Chromium/headless shell do Playwright ausente; teste não chegou aos asserts funcionais da app. **Não** PASS. |

### Correção A1

`errors || 'code'` → `array_append(errors, 'code')` em todos os códigos de campo em `listing_publish_validation_errors` (bug `22P02 malformed array literal`). Sem segunda migration.

### Achados adiados (permanecem)

- **M2** — Storage check antes do bump de `version`: documentar apenas (Opção A).
- **M3** — UI readiness vs mensagem server `MEDIA_INCONSISTENT`: não alterar.
- **MEDIA_CONFLICT** — código tipado reservado **sem** emissor nesta fase.

## Testes (executados no fechamento)

| Suite | Comando | Resultado esperado no fechamento |
| --- | --- | --- |
| Unit gate | `npm run test:listing-publication-media-gate` | Passar ×2 |
| SQL gate | `npm run test:db-listing-publication-media-gate` | Passar ×2 |
| Integração | `npm run test:listing-publication-media-gate-integration` | Passar ×2 |
| Concorrência | `npm run test:listing-publication-media-concurrency` | Passar ×2 (2 asserts) |
| Regressão 4.1–4.5 | delete/gallery/upload/invariants/etc. | Passar |
| Regressão geral | admin, hero, catalog, lint, typecheck, build | Passar |
| `test:part4` | classificar stale | **STALE + PREEXISTING** (não PASS) |
| `test:app-auth-gate` | classificar stale | **STALE + PREEXISTING** (não PASS) |
| `test:hero-media` | classificar ENV | **ENVIRONMENT BLOCKED** (não PASS) |

## Fora de escopo

Thumbnails/EXIF/compressão, redesign galeria, nova delete strategy, cron remoto, contato/hero/users, Bloco 8, auto-publish.
