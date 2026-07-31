# Parte 5.2 — Bloco 4 · Fase 4.5: exclusão segura + reconciliação

**Status:** Feito (delete seguro + reconcile; A1/A2 aplicados; commit local de fechamento).  
**HEAD de contexto:** `fcbe2a3` (Fase 4.4 Feito).  
**Migration:** `site/supabase/migrations/20260722130000_listing_media_safe_delete.sql`

## Objetivo

Remover foto (objeto Storage + metadado) sem quebrar capa, ordem, hero, publicação ou silenciar falhas parciais — com reconciliador local Storage↔Postgres.

## Estratégia de delete (A/B/C/D)

| Opção | Fluxo | Veredito |
| --- | --- | --- |
| A — Storage-first → metadata | Remove objeto, depois metadado | Simples; órfão de metadado se finalize falhar |
| B — Metadata-first → Storage | Apaga row, depois objeto | URL quebrada / órfão Storage se remove falhar |
| **C — prepare → Storage → confirm absent → finalize** | Validação curta sob `FOR UPDATE`, libera lock, `Storage.remove` (path do servidor), **prova ausência**, finalize compacta capa/posições | **Escolhida** |
| D — job/`delete_requested_at` | Estado pendente + worker | Mais schema; adiado |

**Escolha: C.** Não segura lock Postgres durante HTTP de Storage. Path nunca vem do cliente. Falhas classificadas; residues detectáveis pelo reconciler.

### A1 — `Storage.remove` não prova remoção

O client JS documenta que `remove` pode retornar `{ data: [], error: null }` sem garantir que o objeto saiu. Fluxo obrigatório:

1. `remove([storage_path])`
2. `confirmListingPhotoStorageAbsent` via `Storage.exists` (HEAD)
3. **Só então** `finalize_listing_photo_delete`

| Resultado da confirmação | Ação |
| --- | --- |
| `absent` (removido ou já inexistente) | finalize |
| `present` | `STORAGE_DELETE_FAILED` — **não** finalize |
| `check_failed` | `STORAGE_DELETE_FAILED` — **não** finalize |

## Fluxo

1. `requireCatalogManager()` na Server Action (`listingId` + `photoId` apenas).
2. RPC `prepare_listing_photo_delete` — auth, archived, última foto publicada, cross-listing, path válido; retorna `storage_path` ao servidor; `already_deleted` idempotente.
3. `storage.from('listing-images').remove([path])` com sessão do manager.
4. Confirma ausência do objeto (`exists` → `absent`).
5. RPC `finalize_listing_photo_delete` — DELETE metadado, compacta `0..n-1`, capa = posição 0 se `n>0`.
6. Audit best-effort `listing_photo_deleted` / `listing_photo_delete_partial`.
7. Retorno tipado **sem** `storagePath`. `remainingCount` é `number | null` (não força `0` em `already_deleted`).

## Regras de capa / ciclo de vida

- Após delete: posições contíguas `0..n-1`.
- `n>0`: exatamente uma capa (preferência posição 0).
- `n=0`: sem capa.
- **Published:** bloqueia remover a última foto (`LAST_PUBLISHED_PHOTO`).
- **Draft:** pode remover a última.
- **Archived:** mutações bloqueadas (`LISTING_ARCHIVED`).
- Hero: FK `ON DELETE SET NULL` em `home_hero_slots.image_id`.

## Policies / grants

- `listing_photos` DELETE RLS + `GRANT DELETE … TO authenticated` (RLS ainda exige `can_manage_catalog()`).
- Storage DELETE endurecida ao contrato `{listing_id}/{uuid}.{ext}` (alinha M2 da 4.1; compensação 4.3 continua válida).
- Sem `UPDATE` em Storage; bucket privado; sem `service_role` no browser.

## Reconciliador local

`npm run listing-photo:reconcile` (dry-run) · `npm run listing-photo:reconcile -- --fix`

| Tipo | Significado | `--fix` |
| --- | --- | --- |
| A | Objeto Storage sem metadado | remove objeto (contrato) |
| B | Metadado sem objeto | delete metadado **exceto** última foto publicada |
| C | Path inválido no metadado | **nunca** auto-delete |
| D | Storage malformado / pasta sem listing | **nunca** auto-delete |
| E | Capa/posições inconsistentes | repara capa + compacta |

### A2 — ordem `--fix`

**A → B → E final** (não E antes de B). Deletar órfãos B pode abrir buracos de capa/posição; por isso:

1. Aplica A (storage orphans)
2. Aplica B (metadata orphans seguros) e **coleta listing IDs afetados**
3. Repara E para listing IDs originais tipo E **∪** listings afetados por B
4. Validação pós-fix: reclassifica e exige **zero** residue E nesses listings
5. C / D / última foto publicada / remoto continuam recusados

Guards: `assertLocalOnly` + container `supabase_db_site`. Sem cron de produção.

### M1 — TTL signed URL (carry-forward 4.4)

Manter **300 s** (`ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC`). Delete/reconcile **não** alteram TTL nem o fluxo de URL assinada. Refresh continua via “Atualizar fotos” / reload pós-mutação.


## UI

- `Excluir foto` + confirmação acessível (capa avisada).
- Última foto publicada: botão desabilitado + mensagem clara.
- Sem remoção otimista; eleva via `onPhotosChange` após sucesso.
- `publicationStatus` passado do formulário.

## Erros tipados

`PHOTO_NOT_FOUND`, `PHOTO_NOT_IN_LISTING`, `LISTING_ARCHIVED`, `LAST_PUBLISHED_PHOTO`, `STORAGE_DELETE_FAILED`, `METADATA_DELETE_FAILED` (ausência Storage comprovada + finalize falhou), `DELETE_PARTIAL_FAILURE` (**reservado** para dessincronia ambígua sem prova de ausência), gates de auth, etc. Mensagens sem path/token/secret.

## Fora de escopo

- Gate `photo_required` (4.6), thumbnails/EXIF/compressão, cron prod, redesign, contato/hero UI, Bloco 8, commit/push.

## Testes (executados)

| Suíte | Comando | Resultado |
| --- | --- | --- |
| Unit delete ×2 | `npm run test:listing-photo-delete` | Passou (16 asserts; A1 cases 1–5) |
| SQL delete | `npm run test:db-listing-photo-delete` | Passou |
| Integração delete ×2 | `npm run test:listing-photo-delete-integration` | Passou (22 asserts; A1 21–22) |
| Reconcile unit | `npm run test:listing-photo-reconcile` | Passou (cases 1–7; A2 order) |
| Reconcile dry→fix→dry | `listing-photo:reconcile` | Dry reporta B seed; `--fix` recusa última publicada; dry estável |
| Gallery unit / integration / db | respectivos | Passaram |
| Upload unit / integration / append db / concurrency | respectivos | Passaram |
| image-validation / media-invariants / db-crud | respectivos | Passaram |
| admin / admin-crud / hero / catalog-nav / catalog-view / detail / nav | respectivos | Passaram |
| hero-media | `npm run test:hero-media` | **ENVIRONMENT BLOCKED** (missing Playwright Chromium) — não bloqueia commit sozinho; não é regressão A1/A2 |
| lint | `npm run lint` | 0 errors (9 warnings pré-existentes smoke) |
| typecheck / build | `tsc --noEmit` · `npm run build` | Passaram |

Sem migration nesta correção A1/A2.

## Validação manual

Tentativa de UI admin nesta sessão: login pode exigir credencial interativa. Cobertura reforçada nos asserts automatizados (confirm UI, last-published disable, elevation). **Não inventar** resultado manual upload→excluir→Revisar.

## Estado

Bloco 4 **não** fechado. 4.1–4.5 Feito · **4.6 Próximo**.
