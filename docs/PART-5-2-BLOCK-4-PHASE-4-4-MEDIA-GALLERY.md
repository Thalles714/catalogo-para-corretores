# Parte 5.2 — Bloco 4 · Fase 4.4: galeria admin, capa e reordenação

**Status:** Implementada / validando (pronta para revisão externa — **não** marcar Feito antes disso).  
**HEAD de contexto:** `fc0fc3d` (Fase 4.3 Feito).  
**Migration:** `site/supabase/migrations/20260722120000_listing_media_gallery_ops.sql`

## Objetivo

Expor no fluxo de create/edit administrativo a galeria de fotos do anúncio: listar com prévia assinada, upload (consumindo 4.3), definir capa e reordenar — sem delete, sem gate de publish, sem processamento de imagem.

## Consulta Next.js (`site/AGENTS.md`)

| Doc instalado | Uso |
| --- | --- |
| `01-getting-started/07-mutating-data.md` | Server Actions / authz dentro da action |
| `02-guides/forms.md` | File input + mutation |
| `02-guides/server-actions.md` | CSRF, retorno tipado seguro |
| `03-api-reference/.../revalidatePath.md` | Invalidar listagens/edit após capa/reorder/upload |
| `03-api-reference/.../refresh.md` | Comparado; UI preferiu estado local da galeria para não apagar campos não salvos do formulário |
| `02-guides/data-security.md` | DAL / session client / não confiar em path do cliente |

## Decisão de localização da galeria — Option B

**Escolha:** nova etapa **“Fotos”** entre Contato e Revisar (não Option A embutida em outra etapa; não página admin paralela).

| Critério | Motivo |
| --- | --- |
| UX idoso / carga cognitiva | Etapa com nome explícito; botões grandes; sem depender de gesto oculto |
| Mobile | Galeria ocupa a largura da etapa; alvos `min-h-11` |
| Autosave | Mutações de mídia são independentes do payload do Bloco 3; não misturam com debounce de campos |
| Risco de esquecer fotos | Passar pela etapa Fotos antes de Revisar reduz omissão; revisão tem link “Editar fotos” |

## Limite de fotos (decisão explícita)

**Único limite: 15 fotos por anúncio** (máquina e rural iguais).

Alternativa 12/20 rejeitada nesta fase para manter mensagem e enforcement simples.

Enforce em:

- SQL `listing_photo_max_count()` + `append_listing_photo` (`limit_reached`)
- App `LISTING_PHOTO_MAX_COUNT` + gate em `uploadListingPhoto`
- UI (contador / desabilita upload no limite)

## Escopo

- `ListingMediaManager` + `ListingPhotoCard`
- Actions: `loadListingGalleryAction`, `setListingPhotoCoverAction`, `reorderListingPhotosAction` (+ upload 4.3 intacto)
- RPCs: `set_listing_photo_cover`, `reorder_listing_photos`; append endurecido com limite
- Audit: `listing_photo_cover_changed`, `listing_photos_reordered` (best-effort)
- Prévia: signed URL TTL **300 s** (`ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC`); bucket privado; sem URL pública; sem service key no browser

## Fora de escopo (explícito)

- Delete final, órfãos, alinhamento DELETE policy fino, última foto publicada, gate publish
- Thumbnails, compressão, conversão, EXIF strip, batch concorrente avançado, idempotency key
- Contato / hero / users / redesign amplo / Bloco 8
- Commit / push

## Concorrência vs Bloco 3 `version`

Capa/reorder fazem `FOR UPDATE` no listing e validam o conjunto atual de IDs de foto. **Não** leem/gravam `listings.version`. Autosave do formulário continua com versionamento otimista do Bloco 3. Unificação fica para Bloco 8.

`MEDIA_CONFLICT` = conjunto stale / incompleto / foto inexistente → UI pede “Atualizar fotos” sem limpar campos do formulário.

## Extensões 4.5 (hooks documentados, não implementados)

Em `listing-photo-gallery.ts` e UI:

- Action `deleteListingPhotoAction`
- RPCs prepare/finalize delete
- Botão de exclusão + confirmação em `ListingPhotoCard`
- Reconciliador Storage↔metadado
- Policy DELETE em `listing_photos`

## Arquivos

| Arquivo | Ação |
| --- | --- |
| `supabase/migrations/20260722120000_listing_media_gallery_ops.sql` | Criar |
| `supabase/tests/block4_phase44_gallery_ops_tests.sql` | Criar |
| `src/lib/media/listing-photo-gallery.ts` | Criar |
| `src/lib/media/listing-photo-gallery-errors.ts` | Criar |
| `src/app/admin/listing-media-actions.ts` | Estender |
| `src/components/admin/listing-media-manager.tsx` | Criar |
| `src/components/admin/listing-photo-card.tsx` | Criar |
| `src/components/admin/listing-form.tsx` | Etapa Fotos |
| `src/app/admin/maquinas/[id]/editar/page.tsx` | Carregar galeria |
| `src/app/admin/imoveis/[id]/editar/page.tsx` | Carregar galeria |
| `src/lib/media/listing-photo-contract.ts` | `LISTING_PHOTO_MAX_COUNT` |
| `src/lib/media/listing-photo-upload.ts` / errors | Limite + `PHOTO_LIMIT_REACHED` |
| `src/lib/storage/signed-url.ts` | `asCatalogManager` (disponível) |
| scripts de teste + `package.json` | Criar/atualizar |
| `docs/PROJECT-STAGES-OVERVIEW.md` | Status 4.4 |

## Correção A1 — estado da galeria elevado ao formulário

**Achado (revisão externa):** a etapa **Revisar** lia `initialPhotos` do carregamento da página. Após upload/capa/reorder na mesma sessão, Revisar podia mostrar “nenhuma foto” mesmo com sucesso na etapa Fotos.

**Reprodução interna**

| Item | Evidência |
| --- | --- |
| Fonte Revisar | `listing-form.tsx` — texto de Fotos usava `initialPhotos.length` |
| Fonte Manager | `listing-media-manager.tsx` — `useState(initialPhotos)` local após mutações |
| Ponto de divergência | Sem callback; manager desmonta ao sair da etapa Fotos; Revisar ficava com o snapshot do SSR |
| Correção mínima | Elevar snapshot **confirmado** via `onPhotosChange` → `useState(initialPhotos)` no form (`currentPhotos`); Revisar usa `currentPhotos` |

**Contrato**

- Callback tipado: `onPhotosChange?: (photos: ListingMediaManagerPhoto[]) => void`
- Disparado só após sucesso confirmado no servidor: reload manual, upload (+ reload signed), capa, reorder
- Reorder otimista fica só no manager até o RPC confirmar (não eleva no erro)
- Em erro: último estado confirmado no form permanece
- Sem `router.refresh` como sync de mídia; sem remount do form por `key` de fotos; campos título/preço/descrição intactos
- Identidade = `photoId`; `previewUrl` é signed URL efêmera (TTL **300 s**, sem persistir URL no DB)

**M3 (local):** conflito de mídia deixava mensagem dupla (`errorMessage` + `statusMessage`). Agora um único `role="alert"` com “Use Atualizar fotos”.

## Achados documentados (sem mudança de comportamento)

| Id | Tema | Decisão |
| --- | --- | --- |
| **M1** | TTL signed URL | Manter **300 s** (`ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC`). Documentado; não alterar nesta correção. Refresh via “Atualizar fotos” / reload pós-upload. |
| **M2** | Runner de concorrência capa/reorder vs autosave | Futuro (Bloco 8 / suíte dedicada). Não exigido para fechar A1. |
| **M3** | Mensagem dupla em `MEDIA_CONFLICT` | Corrigido localmente na UI (ver acima). |

## Testes (executados nesta correção A1)

| Suíte | Comando | Resultado |
| --- | --- | --- |
| Unit gallery (+ A1) ×2 | `npm run test:listing-photo-gallery` | **Passou** (11 asserts, incl. elevation + behavioral) |
| SQL RPCs 4.4 | `npm run test:db-listing-photo-gallery` | **Passou** |
| Integração 4.4 | `npm run test:listing-photo-gallery-integration` | **Passou** (cleanup OK) |
| Upload unit 4.3 | `npm run test:listing-photo-upload` | **Passou** |
| Upload integração 4.3 | `npm run test:listing-photo-upload-integration` | **Passou** |
| Image validation 4.2 | `npm run test:image-validation` | **Passou** |
| DB invariants 4.1 | `npm run test:db-media-invariants` | **Passou** |
| DB append 4.3 | `npm run test:db-append-listing-photo` | **Passou** |
| Admin + CRUD asserts | `npm run test:admin` / `test:admin-crud` | **Passou** |
| DB CRUD Bloco 3 | `npm run test:db-crud` | **Passou** |
| lint | `npm run lint` | 0 errors (warnings pré-existentes em smoke scripts) |
| typecheck | `npm run typecheck` | **Passou** |
| build | `npm run build` | **Passou** |

Regressão 4.1–4.3 e admin/lint/typecheck/build: coberta acima nesta correção A1.

## Validação manual (desktop + mobile)

Relatar na revisão externa (sem screenshots no git):

- Desktop: etapa Fotos, upload JPEG, capa, Subir/Descer, conflito → Atualizar fotos, formulário preserva texto não salvo
- **A1:** upload com galeria vazia no load → Revisar mostra contagem/capa atual (não “nenhuma foto”)
- 320 / 375 / 768: alvos tocáveis, empty state, sem delete falso
- Arquivado: leitura sem mutação

**Bloqueio de credencial (esta sessão):** página admin aberta redirecionou para `/login` a meio da verificação A1 (sessão expirada). Sem bypass de política de credenciais. Cobertura A1 reforçada nos asserts estruturais + comportamentais automatizados — **não** inventar resultado manual de upload→Revisar.

## Estado

Bloco 4 **não** fechado. 4.4 implementada/validando → revisão externa (A1 corrigido). Próximo: **4.5**.