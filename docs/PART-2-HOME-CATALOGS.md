# Parte 2 — Home e catálogos públicos

**Status:** implementada no código · aguardando revisão técnica e visual  
**Data:** 2026-07-18  
**Sem commit** até aprovação visual.

---

## 1. Arquitetura das páginas

| Rota | Função |
|------|--------|
| `/` | Home pública (entrada para os dois segmentos) |
| `/maquinas` | Catálogo de máquinas (Server Component + search params) |
| `/fazendas-sitios` | Catálogo de imóveis rurais |
| `/maquinas/[slug]` | Stub mínimo (Parte 3 fará o detalhe completo); `published` only → senão **404**; `noindex,nofollow` |
| `/fazendas-sitios/[slug]` | Idem |

`loading.tsx` dos catálogos vive em `(list)/` para **não** compartilhar Suspense com `[slug]` (Next 16: sibling `loading.tsx` fazia `notFound()` retornar HTTP 200).
| `/produtos` | **308** `permanentRedirect` → `/` (sem catálogo duplicado) |

Chrome público: `SiteHeader` + `SiteFooter` via `SiteShell`.  
`/design-system`, `/admin`, `/login` **não** usam o shell comercial.

Copy centralizada em:

- `src/data/site-content.ts`
- `src/data/navigation.ts`
- `src/data/contact.ts`

---

## 2. Camada de consulta

| Arquivo | Papel |
|---------|--------|
| `src/lib/listings/queries.ts` | Featured + catálogos + opções de filtro |
| `src/lib/listings/mappers.ts` | Row → `CatalogListing` (UI) |
| `src/lib/listings/covers.ts` | URLs assinadas da capa |
| `src/lib/listings/search-params.ts` | Parse/normalize URL |
| `src/lib/listings/types.ts` | Tipos de UI |
| `src/lib/listings/constants.ts` | `CATALOG_PAGE_SIZE=12`, featured=4, TTL, revalidate |
| `src/lib/listings/public-filters.ts` | Regras published + available/reserved |

Consultas em **Server Components**; cliente anon do Supabase; **sem** `service_role`.

Revalidação: `export const revalidate = 60` (`PUBLIC_LISTINGS_REVALIDATE_SEC`).

---

## 3. Filtros (URL)

### Máquinas (`/maquinas`)

`categoria`, `marca`, `status` (`available`\|`reserved`), `ano_min`, `ano_max`, `cidade`, `sort`, `page`

### Imóveis (`/fazendas-sitios`)

`tipo` (`farm`\|`homestead`\|`smallholding`\|`other`), `area_min`, `area_max`, `cidade`, `status`, `preco_min`, `preco_max` (R$), `sort`, `page`

Parâmetros inválidos são **descartados** (não quebram a página).  
Processamento no servidor; formulários GET.

---

## 4. Ordenação

**Máquinas:** `recent` · `year_desc` · `year_asc` · `price_asc` · `price_desc`  
**Imóveis:** `recent` · `area_desc` · `area_asc` · `price_asc` · `price_desc`

**Preço nulo:** ordenação PostgREST com `nullsFirst: false` (nulos no fim). UI: **“Consulte o valor”**.

**Ano/área:** após `range`, ordenação refinada na página atual (PostgREST nested order pouco confiável) — documentado; ordenação global por ano/área pode ser refinada depois se necessário.

---

## 5. Paginação

- `page` na URL; tamanho `CATALOG_PAGE_SIZE` (12)
- `range()` + `count: 'exact'`
- Página inválida → clamp / refetch da página válida
- Controles acessíveis; ocultos se `pageCount <= 1`
- Filtros preservados nos links

**Limitação de demo (seed atual):** há poucos anúncios published (`~2` máquinas, `~1` imóvel), abaixo de `CATALOG_PAGE_SIZE`. A UI de paginação **não aparece** visualmente até haver mais de 12 resultados. Cobertura multi-página: testes em `assert-catalog-search-params.mjs` (math + preservação de filtros entre páginas). Sem seed extra nesta auditoria.

---

## 6. Status

| publication | commercial | Home / catálogo |
|-------------|------------|-----------------|
| published | available / reserved | Sim |
| published | sold | **Não** |
| draft / archived | * | **Não** |
| featured Home | + `is_featured=true` | Sim |

RLS **não** foi alterada para esconder vendidos (detalhe sold continua possível na Parte 3).

---

## 7. Storage / imagens

- Bucket privado `listing-images`
- Helper único: `createListingImageSignedUrl` + `signListingCover(s)`
- Sem `getPublicUrl()`
- Sem assinatura se listing não `published`
- TTL capa: 3600s
- Falha → placeholder “Sem imagem disponível”
- `next/image` com `sizes`; `unoptimized` (URL assinada dinâmica)
- Prioridade só no primeiro card da 1ª página quando há resultados

---

## 8. Conteúdo provisório

Ver `docs/CONTENT-PENDING.md` §9.  
Nome público em uso: **Imóveis Rurais PI** (logo visual “Piauí Tratores”).

WhatsApp demonstrativo: `(00) 00000-0000` via `lib/whatsapp.ts` (CTAs interceptados em modo portfólio).  
Instagram `@catalogorural.demo` · CRECI `0000/UF — Demonstração`.

---

## 9. SEO básico

- Metadata Home / Máquinas / Fazendas
- `metadataBase` / `getSiteUrl()` (`NEXT_PUBLIC_APP_URL` ou localhost)
- Domínio definitivo **pendente**
- `/design-system` e `/admin` → `noindex`

---

## 10. Testes

```bash
npm run test:cn
npm run test:filters   # public-filters + catalog search params / WhatsApp / paginação
npm run lint
npm run typecheck
npm run build
```

---

## 11. Fora de escopo (Parte 2)

Páginas individuais completas · CRUD admin · LPs Ads · tracking · deploy/Vercel · domínio · GA / Meta / Ads.

---

## 12. Decisão `/produtos`

Ver `docs/decisions.md` **D-027**: redirect permanente para Home.
