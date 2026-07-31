# Parte 4 — Redesign global orientado a catálogo

**Data:** 2026-07-20  
**Escopo:** redesign público (chrome, tipografia, busca, home merchandising, hero).  
**Fora de escopo:** Admin CRUD / upload (`PROJECT-PLAN` Parte 4 oficial permanece intacta).

## Referência

Arquitetura e comportamento inspirados em Vostok Europe (`design-intelligence-library/references/vostok-europe.us`):

- topbar com logo central e distribuição ampla esquerda / centro / direita;
- busca como **extensão da topbar** (não modal central);
- mega menu amplo;
- home de merchandising (não landing longa);
- hero catalog-first com carrossel horizontal.

**Não copiado:** identidade VE, vermelho, Proxima Nova, fotos, textos, medidas exatas.

Identidade Piauí preservada: verde `#005400`, laranja `#FCA830`, WhatsApp via `lib/whatsapp.ts`.

## Tipografia — Syne + Inter

| Item | Valor |
|------|--------|
| Display | **Syne** (títulos; pesos 500–800) |
| Corpo / UI | **Inter** (pesos 400–700) |
| Fonte | `next/font/google` |
| Hierarquia | Syne para display/h1–h3; Inter para corpo, labels, admin |
| Licença | **SIL Open Font License 1.1** |

Redesign visual 2026-07 (norte Coffee-Tech): Syne volta como display; Inter permanece no corpo. Manrope foi removida na Parte 4.

## Arquitetura

1. **Topbar** — esquerda: Catálogo / Imóveis rurais / Máquinas / Sobre / Contato; centro: logo geometricamente centralizada; direita: Buscar + WhatsApp. Container amplo (~96vw). Home transparente no topo do hero; torna-se sólida após ~48–72px de scroll (sentinel ~56px); páginas internas começam sólidas.
2. **Busca** — substitui a faixa da topbar (`BUSCAR` + input `Buscar`); glass leve (~5px blur); resultados expandem abaixo; `GET /api/search?q=` (anon + RLS); grupos Imóveis / Máquinas.
3. **Hero** — até 2 slides via `getHomeHeroSlides()`:
   - **Prioridade:** admin (`featured_in_hero` — stub até migration) → featured com foto assinada → recente com foto → placeholder local ilustrativo.
   - Placeholders temporários: `/images/hero/hero-fazenda.png` (rural) e `/images/hero/hero-trator.png` (máquina), com copy DEMO quando disponível; alts deixam claro que são mídias ilustrativas (não fotos dos anúncios).
   - Autoplay: **6s** de leitura por slide; transição horizontal **650ms** (entrada da direita para a esquerda); trilhos finos + barra de progresso no slide ativo; pausa em hover/foco/busca/`prefers-reduced-motion`.
4. **Home** — hero → recentes → categorias imóveis → categorias máquinas → destaques → institucional reduzido → footer.
5. **Catálogos / detalhe** — contratos Grade/Lista, filtros, paginação e galeria preservados; tipografia e chrome alinhados.
6. **Scroll de rota** — `RouteScrollToTop`: soft navigation abre no topo; âncoras e voltar/avançar preservados; filtros/paginação não forçam topo.

## Admin (preparação, sem migration nesta etapa)

Tipos/stubs em `site/src/lib/listings/home-hero.ts`:

- `featured_in_hero`, `hero_order`, `hero_image_id` (documentados, ainda não no schema);
- `pickAdminHeroRows()` retorna `[]` até SELECT + migration;
- o carrossel recebe apenas `HomeHeroSlide[]` normalizado (não distingue origem da imagem na UI).

## Contratos preservados

- `piaui.catalogView` (Grade | Lista)
- Search params de filtros
- Paginação tradicional
- Detail: galeria, resumo, specs, relacionados, WhatsApp
- Sem `service_role`, sem libs novas de mídia/UI

## Evidências locais

Capturas/vídeo de revisão em `docs/part-2-3-review-evidence/` (pasta gitignored — não versionar).
