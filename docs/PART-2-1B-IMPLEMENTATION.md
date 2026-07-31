# Parte 2.1B — Implementação “Campo técnico”

**Base:** checkpoint auditoria `6a50bb7` (`docs: define visual direction and motion system`)  
**Base técnica Parte 2:** `f56a40f`  
**Status:** implementação visual nas rotas públicas — **sem commit final** (aguardar revisão).  
**Fora de escopo:** Parte 3, CRUD, banco, Supabase, migrations, RLS, Storage, libs de motion.

---

## Mudanças por rota

### `/`
- Hero tipográfico full-bleed ink + composição gráfica (`data-media-slot="home-hero"`); 2 CTAs; sem WhatsApp no hero; sem logo em caixa.
- Seletor de segmentos full-width (máquinas verde / imóveis laranja); cover real opcional se listing publicado tiver foto.
- Destaques com layout 0/1/2/3+ (`FeaturedListingsBlock` + `FeaturedListingCard`).
- Prova de confiança tipográfica (CRECI, WhatsApp, Piauí, Instagram).
- Como funciona: lista 01–03 editorial.
- Sobre assimétrico + `data-media-slot="home-about"`.
- CTA final integrado ao footer ink.

### `/maquinas` e `/fazendas-sitios`
- Cabeçalho editorial (faixa soft + H1 Syne grande + contagem).
- Filtros híbridos: tabs underline (categoria/tipo) + avançados flat + sort.
- Grid até 3 colunas; cards mídia-first; paginação com números.

### `/design-system`
- Tokens motion 2.1B, placeholders gráficos, FilterBar flat + tabs demo. `noindex` preservado.

---

## Componentes

| Ação | Arquivo |
|------|---------|
| criar | `components/home/*`, `motion/*`, `media/media-slot.tsx`, `listings/featured-listing-card.tsx`, `lib/listings/featured-layout.ts` |
| refinar | `site-header`, `site-footer`, `card`, `listing-card`, `filter-bar`, `machine-filters`, `rural-filters`, `catalog-pagination`, `category-badge`, `states`, `globals.css`, `site-content` |
| reutilizar | queries, search-params, covers signed, WhatsApp, RLS |

---

## Poucos anúncios

| Count | Comportamento |
|-------|----------------|
| 0 | Empty editorial + link catálogo + WhatsApp |
| 1 | `FeaturedListingCard` largo |
| 2 | grid 2 col |
| 3+ | grid até 3 col; limite Home = 3; “Ver todos” |

---

## Filtros híbridos

- **Nível 1:** Links underline (preservam params avançados).
- **Nível 2:** FilterBar flat; mobile drawer; Escape + foco + scroll lock; chips; limpar (mantém categoria/tipo se ativo).

---

## Media slots

`home-hero`, `home-about`, `home-trust` (atributo no trust). Sem vídeo; fallback gráfico finalizável. Contrato em `MediaSlot`.

---

## Motion

Header compacto (IntersectionObserver); hero enter CSS; Reveal once Home; card hover scale 1.02; filtros/menu/CTA. Tokens em `globals.css`. Sem Framer/GSAP.

## Reduced motion

Estado final imediato; classes `motion-reduce:*`; media query global.

## Placeholders

`ListingPhotoPlaceholder` / `graphic-machine` / `graphic-rural` / `graphic-field` — “Sem foto”; nunca logo como foto do anúncio.

---

## Diferenças vs auditoria

- Hero sem fotografia obrigatória (conforme adendo mídia).
- Segmentos usam cover real só se existir; senão gráfico.
- CTA final no footer (não seção Home separada).
- Status no card só quando `reserved` (reduz dashboard look).

## Adiados

- Vídeo editorial no hero; fotos institucionais do cliente; regen `database.ts`; CRUD Parte 3.

---

## Testes

- `npm run test:cn`
- `npm run test:filters`
- `npm run test:featured` (novo)
- `npm run test:menu-focus`
- lint / typecheck / build
