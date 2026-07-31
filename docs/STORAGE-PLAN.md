# Storage — listing-images (implementação 0B.2)

**Atualizado:** 2026-07-18

## Bucket

| Item | Valor |
|------|--------|
| Nome | `listing-images` |
| Público | **false** (privado) |
| Path | `{listing_id}/{uuid}.{ext}` |
| Limite | **5 MB** (`file_size_limit`) |
| MIME allowlist (bucket) | `image/jpeg`, `image/png`, `image/webp` |

Migração: `supabase/migrations/20260718120400_storage.sql`.

## Políticas

| Operação | Regra |
|----------|--------|
| SELECT | `is_admin()` **ou** pasta = UUID de listing com `publication_status = published` |
| INSERT/UPDATE/DELETE | somente `is_admin()` |

Draft/archived: objetos sob o `listing_id` **não** são legíveis por anon (porque `is_published_listing` é falso). Admin lê tudo.

## Limitações honestas

- A policy usa `(storage.foldername(name))[1]::uuid` — paths devem seguir a convenção.  
- Validação **magic bytes** do arquivo ainda será na Server Action (Parte 4) — o bucket restringe MIME declarado/tamanho, não substitui inspeção de conteúdo.  
- Nomes originais do usuário **nunca** são usados (app gera UUID).  
- Órfãos: limpeza na exclusão de listing/foto (Parte 4).

## Estratégia de URL assinada (0B.3)

Ver `docs/PART-0B3-VALIDATION.md` e `src/lib/storage/signed-url.ts`.

- Bucket privado; `createSignedUrl` no servidor  
- Proibido `getPublicUrl()`  
- Prova interna: `/internal/storage-proof` (admin)  
- TTL curto; não cachear URL em CDN compartilhado
