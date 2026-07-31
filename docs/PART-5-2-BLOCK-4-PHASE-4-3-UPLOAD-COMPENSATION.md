# Parte 5.2 — Bloco 4 · Fase 4.3: upload server-side + compensação

**Status:** Feito (upload server-side + compensacao; M1/M2 aplicados; pronto para commit local).
**HEAD de contexto:** `15f9d62` (Fase 4.2 marcada completa).
**Migration:** `site/supabase/migrations/20260721151000_append_listing_photo.sql` (mínima, justificada).

## Objetivo

Escrever um objeto imutável validado no bucket privado `listing-images` e persistir metadado/posição/capa via RPC atômico, com compensação comprovável se a gravação de metadados falhar — **sem** UI de galeria, reorder, delete final, gate de publish, thumbnails ou processamento de imagem.

## Escopo

- Server Action `uploadListingPhotoAction(listingId, file)`
- Biblioteca `uploadListingPhoto` (Storage-first + compensação)
- Erros tipados (`UPLOAD_FAILED` / `METADATA_INSERT_FAILED` / `COMPENSATION_FAILED` + gates)
- RPC `append_listing_photo` + enum `listing_photo_uploaded`
- Testes unitários (mocks) + integração Storage local + SQL do RPC
- `server-only` como dependência direta; `bodySizeLimit` 6mb
- Documentação desta fase

## Fora de escopo (explícito)

- Alterar/reimplementar validação 4.2 ou invariantes 4.1 (apenas consumir)
- UI galeria / drag-drop / reorder / capa manual / delete final
- Job de órfãos (4.5), gate última foto, gate publish (4.6)
- Thumbnails, conversão, EXIF strip, compressão, tokens assinados no browser
- Multi-upload concorrente na UX, contato/hero/users
- Commit / push / ambiente remoto

## Consulta Next.js (`site/AGENTS.md`)

| Doc instalado | Uso |
| --- | --- |
| `01-getting-started/07-mutating-data.md` | Server Actions / Server Functions; authz dentro da action |
| `02-guides/forms.md` | FormData/File como entrada de mutation |
| `02-guides/server-actions.md` | CSRF, body size default 1MB, retorno seguro |
| `03-api-reference/.../serverActions.md` | `bodySizeLimit` para uploads ≤5 MiB + overhead multipart |
| `01-getting-started/15-route-handlers.md` | Comparado; não escolhido para esta mutation |
| `03-api-reference/.../runtime.md` | Runtime Node (default); Edge não usado |
| `02-guides/data-security.md` | DAL / `server-only` / não confiar em input do cliente |

## Decisão de endpoint: Server Action (não Route Handler)

**Escolha:** `site/src/app/admin/listing-media-actions.ts` (`"use server"`).

**Motivos:**

1. Bloco 3 já muta o catálogo com Server Actions (`listing-actions.ts`) + `requireCatalogManager` + resultados tipados + `revalidatePath`.
2. Docs Next.js tratam Server Actions como superfície de mutation com `File`/`FormData`.
3. Route Handlers ficam para APIs HTTP não-mutation / BFF; aqui não há consumidor externo.

**Runtime:** Node (default App Router). Bytes + `crypto` não usam Edge.
**bodySizeLimit:** `experimental.serverActions.bodySizeLimit = "6mb"` (fotos até 5 MiB + multipart).
**`server-only`:** instalado como dependência direta; importado na action e em `listing-photo-upload.ts`.

## Justificativa da migration

A Fase 4.1 **adiou** RPCs de galeria. Sem RPC, `SELECT max(position)` + `INSERT` corre sob `UNIQUE(listing_id, position)` e o índice parcial de capa. A migration mínima adiciona:

1. `append_listing_photo` — `FOR UPDATE` no listing, calcula posição, marca capa se `position = 0`, valida path/`photo_id`, nega `archived`/`forbidden`/`not_found`.
2. `listing_photo_uploaded` no enum `admin_activity_action`.

Sem colunas MIME/size/dims (ausentes no schema 4.1 — mantidas só no retorno da app). Sem job de órfão.

## Fluxo (Storage-first)

1. `requireCatalogManager()` na Server Action.
2. Reconsulta listing; nega inexistente / `archived`; permite `draft` / `published`.
3. Valida bytes **somente** via `validateListingPhoto` + contrato 4.2.
4. Gera `photoId` (`crypto.randomUUID`) e path `{listing_id}/{photo_id}.{ext}`.
5. Upload Storage (`listing-images`, `upsert: false`, MIME do conteúdo validado).
6. RPC `append_listing_photo`.
7. Se metadado falhar → `storage.remove([path])`.
8. Se remove falhar → log seguro `{listingId, storagePath}` + `COMPENSATION_FAILED` (órfão possível até 4.5).
9. Audit best-effort `record_admin_activity(listing_photo_uploaded)` — falha de audit **não** desfaz upload.
10. Retorno tipado **sem** `storagePath` ao cliente; MIME/size/dims no sucesso.

## Contrato de erros

| Código | Quando |
| --- | --- |
| `UNAUTHENTICATED` / `FORBIDDEN` / `UNCONFIGURED` | Gate da action |
| Códigos 4.2 | Validação de arquivo |
| `NOT_FOUND` / `ARCHIVED` / `INVALID_INPUT` / `INVALID_PATH` / `CONFLICT` | Domínio / path / colisão |
| `UPLOAD_FAILED` | Storage falhou (sem metadado) |
| `METADATA_INSERT_FAILED` | Metadado falhou; compensação removeu objeto |
| `COMPENSATION_FAILED` | Metadado falhou **e** delete Storage falhou |

Mensagens públicas seguras — sem path bruto de erro Postgres/Storage, tokens ou secrets.

## Auditoria

`record_admin_activity` com `listing_photo_uploaded`, metadata mínima `{photo_id, position, is_cover}` — **best-effort** (padrão Bloco 3: sucesso de negócio não depende do log).

## Limite de quantidade de fotos

**Indefinido** no plano 4.0 §13 e no schema. **Não** inventado bloqueio nesta fase. Risco registrado para **4.4**.

## Arquivos

| Arquivo | Ação |
| --- | --- |
| `supabase/migrations/20260721151000_append_listing_photo.sql` | Criar |
| `supabase/tests/block4_phase43_append_listing_photo_tests.sql` | Criar |
| `src/lib/media/listing-photo-upload.ts` | Criar |
| `src/lib/media/listing-photo-errors.ts` | Criar |
| `src/app/admin/listing-media-actions.ts` | Criar |
| `scripts/assert-listing-photo-upload.mjs` | Criar |
| `scripts/assert-listing-photo-upload-integration.mjs` | Criar / corrigir teardown privilegiado |
| `scripts/assert-append-listing-photo-concurrency.mjs` | Criar (M2) |
| `scripts/local-supabase-privileged.mjs` | Criar (helpers locais privilegiados) |
| `scripts/run-block4-phase43-db-tests.mjs` | Criar |
| `scripts/listing-photo-upload-test-register.mjs` (+ stub hooks) | Criar |
| `next.config.ts` | `bodySizeLimit` |
| `package.json` | scripts + `server-only` |
| `src/types/database.ts` | Regenerado local |
| `docs/PART-5-2-BLOCK-4-PHASE-4-3-UPLOAD-COMPENSATION.md` | Este doc |
| `docs/PROJECT-STAGES-OVERVIEW.md` | Status 4.2/4.3/4.4 |

## Testes (executados localmente)

| Suíte | Comando | Resultado |
| --- | --- | --- |
| Unit (mocks) | `npm run test:listing-photo-upload` ×2 | Passou |
| Integração Storage | `npm run test:listing-photo-upload-integration` ×3 (sem db reset) | Passou; residual 0 após cada run; catálogo estável (7 listings) |
| Concorrência RPC | `npm run test:db-append-listing-photo-concurrency` ×2 | Passou; posições 0+1; residual 0 |
| SQL RPC | `npm run test:db-append-listing-photo` | Passou |
| Image validation 4.2 | `npm run test:image-validation` | Passou |
| DB media 4.1 | `npm run test:db-media-invariants` | Passou |
| DB CRUD | `npm run test:db-crud` | Passou |
| Admin / admin-crud | `npm run test:admin` / `test:admin-crud` | Passou |
| lint / typecheck / build | respectivos | Passou (lint: 0 errors, warnings pré-existentes em smoke scripts) |

Cobertura unitária: path, auth/gates via mocks, archived, arquivo inválido, upsert false, capa/posição, colisão, falhas storage/metadata/compensação, erros seguros, estrutura da action.

Cobertura integração (Supabase local, sessão autenticada; teardown privilegiado local — service role só no runner de teste): admin/editor OK; user/anon falham; inexistente/archived; objeto privado; path contrato; upsert sem overwrite; primeira capa; segunda posição; compensação remove objeto; COMPENSATION_FAILED + DELETE Storage policy (4.1 M2); signed read OK; pre-clean + finally + post-assert.

## Riscos residuais

1. Órfão Storage se compensação falhar — sem job 4.5 ainda.
2. Máx. de fotos por listing indefinido.
3. Sem `DELETE` RLS em `listing_photos` (4.5) — cleanup admin de metadados limitado.
4. Limite de memória Server Action em uploads próximos de 5 MiB.
5. Audit best-effort pode omitir linha sem falhar o upload.
6. Duplo clique / idempotencia de upload nao tratados nesta fase — reservados para **4.4**.

## Relação com outras fases

| Fase | Relação |
| --- | --- |
| 4.1 / 4.2 | Consumidas; intactas |
| 4.3 | Esta fase |
| 4.4 | Próxima — capa/ordem/galeria admin; decidir máx. fotos |
| 4.5 | Órfãos / delete metadata |
| 4.6 | `photo_required` |

## Incidente de fixtures (cleanup local) + teardown privilegiado

**Sintoma:** o runner de integração autenticado limpava via cliente admin (`listing_photos` / `listings` DELETE sob RLS). Sem política DELETE em `listing_photos` (adiada à 4.5), o `finally` era best-effort e falhava em silêncio — sobravam dezenas de drafts `Phase 4.3 integration draft` / `phase43-*` e metadados de foto (objetos Storage já compensados/removidos → 0 no bucket).

**Auditoria (antes do cleanup one-time, DB local apenas):**

| Tipo | Quantidade |
| --- | --- |
| Listings (`Phase 4.3 integration draft` / `phase43-%`) | 43 |
| `listing_photos` desses listings | 18 |
| Objetos Storage `listing-images` | 0 |
| `admin_activity_log` (`listing_photo_uploaded`) | 0 |
| Profiles / auth users da suíte SQL (`b100…`) | 0 |
| Preservados | `Original` + demos + rascunhos reais (7 listings não-fixture) |

**Cleanup one-time:** IDs exatos apenas (sem DELETE por data); ordem audit → photos → details → listings via `docker exec … psql` como `postgres`. Storage SQL bruto bloqueado por `storage.protect_delete` — irrelevante (0 objetos). `Original` confirmado intacto; contagens fixture = 0.

**Correção permanente do runner** (`assert-listing-photo-upload-integration.mjs` + `local-supabase-privileged.mjs`):

1. Guards: host local (`127.0.0.1`/`localhost`), container esperado `supabase_db_site`, rejeita URL não-local / com cheiro de prod.
2. Pre-clean de leftovers comprovados da suíte (título + prefixo `phase43-`).
3. Tracking de IDs criados (listings, photos, storage paths).
4. `try/finally` **sempre** chama teardown privilegiado (psql postgres para metadados; Storage API com service role local para objetos — nunca DELETE RLS autenticado como caminho principal).
5. Post-assert falha se residual da suíte permanecer.
6. Sem credenciais/project refs de produção; sem imprimir secrets.

## Suíte oficial de concorrência (RPC)

`scripts/assert-append-listing-photo-concurrency.mjs` · `npm run test:db-append-listing-photo-concurrency`

- Duas sessões autenticadas independentes (admin + editor).
- `Promise.allSettled` em `append_listing_photo` (não sequencial).
- Espera: posições exatamente `{0,1}`, exatamente uma capa, IDs/paths distintos, sem `conflict`/`unique_violation`, metadados completos (2 rows).
- Cleanup privilegiado em `finally` + post-assert zero residual (`Phase 4.3 concurrency draft` / `phase43-conc-`).
- **Não** altera a RPC sem defeito comprovado — o lock `FOR UPDATE` no listing serializa as duas escritas.

## Ambiente

Somente Supabase **local**. Sem acesso remoto/produção neste bloco.

## Estado

Bloco 4 **não** está fechado. Após M1 (cleanup/teardown) + M2 (concorrência oficial): pronto para commit se a bateria local passar. Adiados: M3 `bodySizeLimit` follow-up, B1–B5, B7–B8, órfãos 4.5.
