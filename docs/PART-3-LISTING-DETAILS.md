# Parte 3 — Páginas de detalhes de imóveis e máquinas

**Status:** implementação local (sem commit)  
**Base Home:** `bfe146c`  
**Rotas:** `/maquinas/[slug]` · `/fazendas-sitios/[slug]`

---

## 1. Arquitetura

| Camada | Arquivos |
|--------|----------|
| Páginas | `app/maquinas/[slug]/page.tsx`, `app/fazendas-sitios/[slug]/page.tsx` |
| View | `components/listings/listing-detail-view.tsx` |
| Galeria | `components/listings/listing-gallery.tsx` (Client) |
| Specs / descrição / relacionados / JSON-LD | `listing-specs`, `listing-description`, `listing-related`, `listing-json-ld` |
| Queries | `fetchPublishedListingDetail`, `fetchRelatedListings` em `lib/listings/queries.ts` |
| Mapper | `lib/listings/detail-mappers.ts` → `DetailListing` |
| Storage | `signListingGallery` em `lib/listings/covers.ts` + `createListingImageSignedUrl` |

- Server Components para página e dados.  
- Cliente anon do Supabase (sem `service_role`).  
- `revalidate = 60` alinhado ao catálogo.  
- Chrome via `SiteShell` (header + footer).

---

## 2. Queries e segurança

### Detalhe
- `publication_status = published` (`publicDetailFilters`).
- Draft / archived / slug inexistente → `null` → `notFound()` (404).
- Sold **publicado** permanece acessível (conforme `STATUS-BEHAVIOR.md`).

### Relacionados
- Mesmo `listing_type`.
- `commercial_status ∈ {available, reserved}` (nunca sold no grid).
- Exclui o anúncio atual (`neq id`).
- Máquina: preferência por mesma categoria (`categories.slug`).
- Imóvel: ordenação por mesmo tipo e município.
- Limite 3; seção omitida se vazio.
- Reutiliza `ListingCard` + capas assinadas.

### Fotos
- Bucket privado; URLs assinadas (TTL 3600s).
- Falha de assinatura → placeholder; galeria não quebra.

---

## 3. Galeria

- Imagem principal + miniaturas só se `> 1` foto assinada.
- Contador `n / total`; botões Anterior/Próxima; setas no teclado com foco no bloco.
- Sem autoplay / sem biblioteca nova.
- Uma foto: sem controles.
- Zero fotos: `ListingPhotoPlaceholder` (máquina vs imóvel).

---

## 4. Campos exibidos

### Comuns
Título, status, localização, preço, descrição (texto seguro), CTA WhatsApp, breadcrumb, link de volta ao catálogo.

### Imóvel rural (quando presentes)
Tipo, área, município/UF, região, recursos hídricos, energia, benfeitorias, distância da cidade, extras JSON seguros, **CRECI 0000/UF — Demonstração**.

Omitidos (não existem no banco / não inventar): aptidão, documentação, latitude.

### Máquina (quando presentes)
Categoria, marca, modelo, ano, potência, horas, condição, tração (se ≠ unknown), município/UF, extras JSON seguros.

Vazios omitidos — sem repetir “não informado”.

---

## 5. WhatsApp

Helper: `buildWhatsAppUrl` (`lib/whatsapp.ts`).

| Estado | Mensagem |
|--------|----------|
| Disponível / reservado · máquina | `whatsapp.machineListing(title)` |
| Disponível / reservado · imóvel | `whatsapp.ruralListing(title)` |
| Vendido | `whatsapp.soldListing(title)` — opções semelhantes |

CTAs: `machineDetailCta` / `ruralDetailCta` (vendido: copy de opções semelhantes).  
`target="_blank"` · `rel="noopener noreferrer"` · número canônico.

---

## 6. SEO

- `title` = título do anúncio (sem prefixo `[DEMO]` na UI; metadata usa `displayTitle`).
- `description` curta via `buildDetailDescription`.
- `canonical` absoluto.
- Open Graph com primeira foto assinada quando houver.
- Sold: `robots: noindex,follow`.
- Draft/inexistente: metadata de fallback + 404 na página.

---

## 7. JSON-LD

- `@type: Product` (máquina e imóvel).
- Nome, descrição, URL, imagens reais, brand/model se máquina.
- `Offer` com preço só se houver `price_cents` e não for sold sem preço; disponibilidade schema.org alinhada ao status.
- Sem reviews, estrelas, estoque inventado ou endereço completo.

---

## 8. Estados

| Status | UI | CTA |
|--------|----|-----|
| available | “Disponível” | Interesse no item |
| reserved | Badge + texto | Interesse / consulta |
| sold | Badge + texto; noindex | Opções semelhantes |

---

## 9. Testes

```bash
npm run test:detail
npm run test:contact
npm run test:featured
npm run test:filters
npm run test:breadcrumb
npm run lint
npm run typecheck
npm run build
```

`assert-listing-detail.mjs` cobre contratos de 404 stub, queries, galeria, WhatsApp, relacionados, metadata/JSON-LD e ausência de `service_role`.

---

## 10. Pendências

- Seed sem anúncio **published + sold** para QA visual de vendido.
- Binários de foto no Storage (seed só metadata) → placeholders locais até upload real.
- Campos de aptidão / documentação / GPS se o cliente fornecer no admin (Parte 4+).
- Confirmação oficial do status CRECI.
- Lightbox ampliado (fora de escopo desta etapa).
- Painel administrativo / CRUD (Parte 4+) — **não iniciado**.
