# Parte 5.2 — Bloco 4 · Fase 4.1: invariantes e autorização de mídia

**Status:** implementada; validação local fechada após correções M1/M3/M4/B3 + docs M2/B1 (sem commit neste relatório).  
**HEAD de contexto:** `a0c898b` (Bloco 3).  
**Migration:** `site/supabase/migrations/20260721150000_listing_media_invariants.sql` (inalterada neste fechamento)

## Objetivo

Formalizar no banco as invariantes de `listing_photos`, a autorização de mídia via `can_manage_catalog()`, políticas mínimas de escrita no bucket privado `listing-images`, e a fundação SQL `listing_has_valid_photo()` para o futuro `photo_required` — **sem** ativar o gate de publicação e **sem** upload/UI.

## Escopo

- CHECK de path alinhado ao contrato existente `{listing_id}/{uuid}.{ext}`
- Helpers SQL reutilizáveis (`listing_photo_storage_path_is_valid`, `listing_images_object_listing_id`, `listing_has_valid_photo`)
- RLS de `listing_photos` com `WITH CHECK` de path válido
- Storage: SELECT para catalog manager + published; INSERT/DELETE mínimos para catalog manager no namespace do listing; **sem** UPDATE
- Testes SQL Phase 4.1 + regressão Block 2/3
- Tipos gerados localmente + aliases de aplicação preservados
- Documentação desta fase

## Fora de escopo (explícito)

- Upload, MIME/magic bytes, processamento de imagem (4.2–4.3)
- Server Actions / Route Handlers de mídia
- UI de galeria, capa, reorder, delete
- RPCs `append_listing_photo` / cover / reorder / delete
- Reconciliação de órfãos Storage↔Postgres (4.5)
- Gate final `photo_required` em `listing_publish_validation_errors` (4.6)
- Ampliação temporária de policies Storage
- Commit / push / ambiente remoto

## Schema anterior (verificado)

| Item | Estado pré-4.1 |
| --- | --- |
| Tabela | `listing_photos(id, listing_id, storage_path, position, is_cover, alt_text, created_at)` |
| FK | `listing_id → listings(id) ON DELETE CASCADE` |
| Ordem | `UNIQUE(listing_id, position)`, `CHECK(position >= 0)`, índice `(listing_id, position)` |
| Capa | índice parcial único `listing_photos_one_cover_per_listing` |
| Path | `UNIQUE(storage_path)`; **sem** CHECK ligando path ao `listing_id` |
| Metadados extras | sem MIME/size/width/height/original_name/status de delete |
| RLS fotos | SELECT published\|catalog_manager; INSERT/UPDATE catalog_manager; **sem** DELETE |
| Bucket | `listing-images` privado, 5 MiB, jpeg/png/webp |
| Storage writes | removidas no Bloco 2 de propósito |
| Storage SELECT | `is_admin()` **ou** pasta de listing publicado |
| Publish | sem `photo_required` (adiado nos Blocos 2/3) |
| Assinatura | `createListingImageSignedUrl` + TTL curto; sem `getPublicUrl()` |

**Contrato de path adotado:** mantido `{listing_id}/{uuid}.{jpg\|jpeg\|png\|webp}` (seed, Storage RLS e plano 4.0). O prefixo `listings/...` do brief não foi adotado — quebraria seeds, policy de pasta e helpers existentes.

## Alterações desta fase

1. Funções de path / folder / foto válida (search_path seguro, grants mínimos).
2. Preflight que **falha** se houver rows incompatíveis com o contrato de path (sem auto-delete).
3. `CHECK listing_photos_storage_path_matches_listing`.
4. Policies `listing_photos` INSERT/UPDATE exigem path válido.
5. Storage SELECT renomeada/ajustada para `can_manage_catalog()` (editores assinam drafts).
6. Storage INSERT/DELETE para catalog managers limitados a `listing-images` + pasta UUID de listing existente + nome no contrato; sem UPDATE.
7. Comentário em `listing_publish_validation_errors` documentando o adiamento do gate.

## Políticas

| Objeto | Política | Quem | Regra |
| --- | --- | --- | --- |
| `listing_photos` | SELECT (existente) | anon/auth | published listing **ou** `can_manage_catalog()` |
| `listing_photos` | INSERT/UPDATE | authenticated | `can_manage_catalog()` **e** path válido |
| `listing_photos` | DELETE | — | ainda ausente (4.5) |
| `storage.objects` | SELECT | anon/auth | bucket `listing-images` e (`can_manage_catalog()` **ou** listing publicado na pasta) |
| `storage.objects` | INSERT | authenticated | catalog manager + listing existente + path contrato |
| `storage.objects` | DELETE | authenticated | catalog manager + listing existente na pasta |
| `storage.objects` | UPDATE | — | ausente de propósito (objeto imutável) |

Anon e `user` comum continuam sem escrita. Não há `service_role` no browser. Path/role/`listing_id` do cliente não são confiáveis além do que o RLS/CHECK impõem.

## Funções

| Função | Uso |
| --- | --- |
| `listing_photo_storage_path_is_valid(listing_id, path)` | Contrato de path; usada em CHECK e RLS |
| `listing_images_object_listing_id(object_name)` | Extrai UUID da 1ª pasta sem cast perigoso |
| `listing_has_valid_photo(listing_id)` | Fundação de `photo_required` — **não** ligada ao publish |

## Definição de “foto válida” (agora)

Existe ao menos uma row em `listing_photos` para o listing cujo `storage_path` satisfaz o contrato de path.  
**Não** conta: path vazio/inválido, URL pública, path de outro listing.  
**Ainda não** exige: existência do objeto em `storage.objects`, MIME real, ausência de job de delete (coluna inexistente).

### B1 — limite conhecido de `listing_has_valid_photo` (docs only)

A definição atual **permanece**: metadado com path no contrato basta. Consequência documentada: uma row em `listing_photos` **sem** objeto correspondente em `storage.objects` ainda pode fazer a função retornar `true`. O gate de publish continua **desligado** (`photo_required` não entra em `listing_publish_validation_errors` nesta fase). Reforço (existência de objeto / delete pendente / órfãos) fica para **4.5/4.6**. **Nenhuma feature deve depender desta função para publicar ainda.**

## Por que o gate de publish não foi ativado

Sem upload administrativo (4.2–4.3), ativar `photo_required` em `listing_publish_validation_errors` / trigger quebraria o fluxo atual do Bloco 3 (publicar máquina/rural sem foto). A função helper existe e é testável; a integração final é a Fase **4.6**.

## Testes

| Suíte | Comando | Resultado local |
| --- | --- | --- |
| Block 2 RLS | `psql` + `block2_rls_policy_tests.sql` | Passou |
| Block 3 CRUD | `npm run test:db-crud` | Passou |
| Phase 4.1 media | `npm run test:db-media-invariants` (2× consecutivas sem reset) | Passou |
| App asserts | `test:admin-crud`, `test:admin`, `test:hero`, `test:catalog-nav`, `test:catalog-view`, `test:detail`, `test:nav` | Passaram |
| Qualidade | `lint` (0 errors / warnings pré-existentes), `typecheck`, `build` | Passaram |
| DB reset | `npx supabase db reset --local` (14 migrations) | Passou |

### Cobertura adicionada no fechamento de validação

- **M1:** SELECT funcional de `listing_images_select_published_or_catalog_manager` (draft vs published; anon/user/editor/admin; pastas inválidas sem cast; bucket distinto).
- **M3:** matriz adversarial table-driven de `listing_photo_storage_path_is_valid` + `listing_images_object_listing_id`.
- **M4:** teardown explícito de objetos Storage (via `storage.allow_delete_query`), `listing_photos`, listings e profiles da suíte + asserts de ausência; suíte repetível.
- **B3:** denegação anon/user de INSERT só aceita `insufficient_privilege` (42501); path estruturalmente válido.

Roteiros comentados `rls_policy_tests.sql` / `status_and_integrity_tests.sql` **não** foram usados como gate (não executáveis).

## M2 — DELETE Storage: risco conhecido, não feature validada (docs only)

- A policy `listing_images_delete_catalog_manager` **existe** e é assertada em `pg_policies`.
- **Não** é exercitada via Storage API nesta fase.
- `storage.protect_delete()` **bloqueia** `DELETE` SQL direto em `storage.objects` (salvo GUC de teste `storage.allow_delete_query=true` usado só no teardown da suíte).
- O parser de pasta (`listing_images_object_listing_id`) é **intencionalmente mais amplo** que o regex de INSERT/CHECK de path: pode devolver UUID da 1ª pasta mesmo quando o nome do objeto falharia o contrato `{listing_id}/{uuid}.{ext}`. A policy DELETE usa o parser + existência do listing; o alinhamento fino com o contrato completo fica para **4.5**.
- Exercício real via Storage API: **4.3**. Nenhuma feature de delete de mídia deve depender desta policy antes das fases 4.3/4.5.

## B2 — env do container Docker (adiado)

O runner `test:db-media-invariants` continua com `docker exec … psql` e SQL self-contained. Ajustar env do container para facilitar deletes/GUCs fica para tooling posterior; não é bloqueante da 4.1.

## Riscos e decisões

1. **Path prefix:** mantido `{listing_id}/...` (não `listings/...`).
2. **SELECT Storage para editor:** alinhado a `can_manage_catalog()` — necessário para preview assinado de draft; anônimo segue só published.
3. **DELETE Storage policy sem exercício via Storage API:** ver secção M2; não é feature validada ainda.
4. **Sem RPCs de galeria ainda:** evitado escopo 4.3–4.5.
5. **Legado publicado sem foto:** inalterado; gate futuro não despublica automaticamente.
6. **`types:generate`:** script agora reanexa aliases `CommercialStatus` / `ListingType` / etc.
7. **`listing_has_valid_photo` sem objeto Storage:** ver B1; não usar para publish ainda.

## Próximos passos → 4.2

Implementar validação server-side de arquivo (`image-validation.ts` + contrato) **sem** escrever Storage: MIME declarado + magic bytes + limites 5 MiB/dimensões, erros seguros, testes unitários. Nenhuma migration obrigatória.

## Relação com 4.2–4.6

| Fase | Depende de 4.1 | Nota |
| --- | --- | --- |
| 4.2 | Path/MIME allowlist alinhados ao CHECK | Só app/validação |
| 4.3 | Policies INSERT/DELETE + helpers | Upload + compensação |
| 4.4 | Índice de capa/posição | UI capa/reorder |
| 4.5 | DELETE metadata + Storage API | Órfãos / última foto |
| 4.6 | `listing_has_valid_photo` | Ligar `photo_required` ao publish |
