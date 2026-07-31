# Parte 2.1A — Auditoria visual e direção

**Status:** documentação apenas — redesign **não** implementado.  
**Checkpoint técnico (Parte 2):** `f56a40f` — `feat: implement public home and catalogs`  
**Escopo desta etapa:** consolidar Parte 2 + auditar referências + definir direção para futura Parte 2.1B.  
**Fora de escopo:** UI, tokens, copy, animações em código, banco, Supabase, Parte 3.  
**Adendo:** caminho canônico CoffeeTech + estratégia de mídia da 2.1B (sem gerar/copiar assets).

---

## 1. Diagnóstico do site atual

Análise das rotas públicas `/`, `/maquinas`, `/fazendas-sitios` (código + composição em 375 / 768 / 1440). O site está funcionalmente sólido; o problema é **linguagem visual de template** — composição repetitiva, fotografia fraca e peso visual igual entre blocos.

### Sintomas de aparência genérica (IA / template)

| # | Rota | Seção | Componente | Causa | Impacto | Prioridade | Solução recomendada |
|---|------|-------|------------|-------|---------|------------|---------------------|
| 1 | `/` | Hero | `page.tsx` hero | Gradiente `from-brand-green-soft via-paper to-rural-soft` + painel com **logo** em caixa `rounded-lg` + sombra; sem composição editorial proprietária | Hero intercambiável com qualquer SaaS rural; marca não “ocupa” o viewport | P0 | Hero tipográfico/composição gráfica full-bleed (sem mídia paga/IA); logo só no header; slot opcional futuro para vídeo editorial com poster |
| 2 | `/` | Hero | CTAs | Três CTAs com peso visual semelhante (primário + secundário + WhatsApp) | Decisão diluída; clutter above the fold | P0 | Um CTA primário + um secundário textual; WhatsApp no header/footer ou CTA final |
| 3 | `/` | Segmentos | dois `Link` cards | Cards brancos espelhados (`rounded-lg`, `border`, `shadow-sm`, bullets em chips) | Composição de “feature grid” genérica; falta escala | P0 | Seletor full-width assimétrico via tipografia + cor de segmento + layout (sem foto paga); opcional capa de anúncio real em destaque se existir; sem card-box |
| 4 | `/` | Destaques | `ListingCard` × N | Mesmo card boxed em todas as seções; grid 4 colunas uniforme | Ritmo de marketplace; sem hierarquia editorial | P1 | Destaques com 1 item dominante + strip; ou grid 3 colunas com mídia maior e metadata mínima |
| 5 | `/` | Como funciona | 3 cards passo | `rounded-lg border bg-paper-elevated` idêntico aos demais | Mais uma fileira de caixas brancas | P1 | Lista numerada editorial (número Syne grande + texto), sem caixa; ou timeline horizontal com divisor |
| 6 | `/` | Sobre | bloco texto | Seção só tipográfica, centralizada em container, sem âncora visual | Quebra de atmosfera; não comunica Piauí | P2 | Split imagem dominante (paisagem PI) + texto estreito; CRECI como metadata tipográfica |
| 7 | `/` | CTA final | bloco `bg-ink` | Bom contraste, mas padrão “banner escuro + botão” previsível | Aceitável, mas sem personalidade local | P2 | Manter contraste escuro; integrar foto de fundo sutil ou linha editorial; um CTA |
| 8 | `/maquinas`, `/fazendas-sitios` | Intro | `h1` + parágrafo | Título utilitário `text-3xl` sem escala display; sem imagem de contexto | Catálogo parece admin público | P0 | Cabeçalho editorial: título Syne grande + uma linha + faixa fotográfica full-bleed curta ou fundo de seção diferenciado |
| 9 | ambas | Filtros | `FilterBar` | Painel isolado `rounded-lg border shadow-sm` flutuando sobre o conteúdo | Componente “widget” desconectado do catálogo | P0 | Integrar filtros à faixa do cabeçalho (underline/tabs ou barra flat sem sombra); chips ativos inline |
| 10 | ambas | Grid | `Card` / `ListingCard` | `rounded-lg` + `border` + `shadow-sm` + borda colorida lateral + badges empilhados | Densidade de UI > produto; sombra/borda reforçam “card SaaS” | P0 | Card = mídia dominante + título + 1–2 specs; tags outline mínimas; sombra só no hover ou nenhuma; diferenciar proporção máquina vs imóvel |
| 11 | ambas | Badges | `CategoryBadge`, `StatusBadge` | Múltiplos badges por card com preenchimento de cor | Ruído visual; aparência de dashboard | P1 | No máximo 1 status + 1 categoria outline; specs como texto metadata |
| 12 | todas | Header | `SiteHeader` | Barra funcional correta, mas sem compactação/scroll state nem presença tipográfica da marca | Header “genérico next marketing” | P1 | Marca tipográfica mais forte; estado scrolled discreto (fundo/padding); CTA único |
| 13 | todas | Footer | `SiteFooter` | Bloco informativo padrão | Sem assinatura de lugar/CRECI em escala | P2 | Footer editorial: CRECI + WhatsApp + Instagram com hierarquia; menos colunas de link |
| 14 | todas | Ritmo | seções | `py-14 sm:py-16` uniforme + quase sempre `ds-container` | Scroll monótono; falta full-bleed | P0 | Alternar full-bleed / container / narrow; paddings 64–128px variáveis; fundos (papel / elevated / ink / foto) |
| 15 | todas | Tipografia | títulos | H2 ~`text-2xl/3xl` em todas as seções com peso semelhante | Sem contraste display vs funcional | P0 | Escala: Syne display (hero/seção) vs Figtree corpo/metadata; um título “grande” por viewport |
| 16 | `/` + catálogos | Imagens | covers / fallback | Seed sem binários → placeholders; hero usa logo | Catálogo sem covers reais parece vazio; Home não pode depender de stock/IA | P0 | Catálogo/PDP: só fotos reais do admin; Home: layout + tipografia + destaques com covers reais quando houver; demais: placeholders locais rotulados |
| 17 | mobile 375 | Catálogo | FilterBar | Form em card compacto ainda “caixa” | Ocupa viewport sem hierarquia | P1 | Filtros em drawer/sheet ou linha colapsável; grid 1 col com imagem alta |
| 18 | 768 | Home | segmentos + grids | Mesma lógica de cards em breakpoint intermediário | Transição desktop→mobile sem composição própria | P2 | Em tablet: segmentos empilhados full-bleed; destaques 2 colunas |

### O que já funciona (manter na 2.1B)

- Arquitetura de rotas, filtros via URL, paginação, covers signed, estados vazios/erro.
- Tipografia base Syne + Figtree e tokens de marca verde/laranja (valores OK; **uso** a refinar).
- Acessibilidade do menu mobile (incl. retorno de foco pós-checkpoint).
- Contato real (WhatsApp, Instagram, CRECI) — conteúdo verdadeiro, não inventado.

---

## 2. Análise CoffeeTech (ao vivo + stills + vídeo)

**URL principal:** https://www.coffee-tech.com/catalog?filter=all  
**Home:** https://www.coffee-tech.com/  
**Caminho canônico local (exclusivo para assets CoffeeTech):**  
`C:\Users\Administrator\Projects\design-intelligence-library\references\www.coffee-tech.com`  

**Não copiar / não reutilizar no repositório piaui:** código, textos, imagens, vídeos, identidade ou cores de marca.

### Estrutura observada

| Aspecto | Observação |
|---------|------------|
| Header | `position: fixed`; transição observada em DevTools: `top 0.3s`, `background 0.5s`, `padding 0.5s`; logo claro/escuro com `opacity 0.5s`; nav com presença forte de CTA (Products laranja + Contact preto) |
| Containers | Conteúdo de catálogo centrado; títulos de página em escala **muito** grande; whitespace generoso entre título, filtros e grid |
| Full-width | Hero home em fundo escuro (`~rgb(13,14,19)`); seções alternam **preto ↔ bege quente** full-bleed; footer escuro |
| Whitespace | Baixa densidade; gaps grandes entre produtos; labels em colchetes `[ Specifications ]` |
| Ritmo vertical | Alternância temática forte (escuro/claro) em vez de fileiras de cards iguais |
| Fundos | Bege/off-white no catálogo (não branco puro); cinza suave atrás do produto no tile |
| Texto × imagem | Produto é protagonista; texto sob a imagem é mínimo (nome + tags) |
| Assimetrias | Home: intro foto+assinatura à esquerda / texto à direita; PDP: máquina grande + painel de features |
| Alinhamentos | Catálogo: título e filtros centrados; cards alinhados em grid regular 3 col (desktop) |
| Densidade | Baixa no marketing; média no catálogo; alta só em specs/accordions |

### Catálogo

| Aspecto | Observação |
|---------|------------|
| Filtros | Linha horizontal de categorias (“All”, Specialty…); ativo = underline grosso preto; sem painel tipo form-card |
| Hierarquia | Imagem > nome > pills outline de categoria/spec |
| Imagens | Studio/render em fundo neutro; cantos arredondados no container da mídia; produto centrado |
| Info por item | Nome + 1–3 tags; sem preço ruidoso no tile (contexto B2B) |
| Tags | Pill outline, uppercase, sem fill pesado |
| Hover | Cursor custom (`cursor__circle`, scale via transform) — **rejeitar** para piaui; hover de card mais sutil |
| Filtrar | Troca de conjunto de produtos na mesma página (query `filter=`) |
| Mobile | Nav colapsa; grid reduz colunas; filtros ainda horizontais/scroll |
| Sem resultados | Não forçado nesta auditoria; estrutura sugere grid vazio sob filtros persistentes |
| Catálogo → PDP | Tile leva a página individual com hero de produto, hotspots, features, accordion de specs, CTA “price quote” |

### Home / institucional

- Hero tipográfico enorme (“Coffee Roasting Reinvented”), fundo escuro, CTA laranja único dominante.
- Narrativa: founder photo + texto editorial; depois grid de produtos; categorias por imagem overlay; depoimento com número grande; lista Technology/Efficiency/Sustainability; news; CTA; footer.
- Números: usados como âncora editorial (ex. “01” em depoimento; contagem em “More Features”).
- Seções com imagem dominante e alternância de layout (não só card grids).

### Motion (somente o observado)

| Elemento | Evidência | Nota |
|----------|-----------|------|
| Header | `top 0.3s`, `background 0.5s`, `padding 0.5s` | Compactação/estado ao scroll |
| Logo | `opacity 0.5s` bright/dark | Troca por contraste de seção |
| Nav overlay | `clip-path` ~`0.6s` `cubic-bezier(0.5, 0, 0, 0.99)` (sessão anterior no catalog) | Menu expressivo |
| Botões filled | `color/border-color 0.6s` `cubic-bezier(0.6, 0.5, 0, 1)` | Easing expressivo longo |
| Cursor circle | `transform/background 0.3s` | Rejeitar |
| Body | `opacity 1s` (provável page/theme) | Não replicar fade de página inteira |
| Vídeo local `videos.mp4` (~68s) | Ver REFERENCE-MAP e frames em `docs/part-2-1-audit-evidence/` | Percurso: home → produtos → filtros → PDP features → specs/CTA |

**Não observado com certeza nesta sessão:** parallax numérico, scroll hijacking, stagger de headline no live (hero tipográfico estático no snapshot). Não inventar.

### Adaptar vs rejeitar (CoffeeTech → piaui)

**Adaptar:** ritmo claro/escuro; catálogo com filtros “linha”, não card; mídia dominante; tags outline; assimetria editorial; header que reage ao scroll; CTA único por zona; specs em accordion limpo (páginas futuras).

**Rejeitar:** cursor custom; clone de paleta laranja-terracotta; Inter como display; hotspots 3D de máquina; carrossel “More Features” com setas circulares como padrão default; tom industrial-café; copy/estrutura de sitemap CoffeeTech.

---

## 3. Biblioteca local — inventário

### CoffeeTech — caminho canônico (único)

**Raiz:** `C:\Users\Administrator\Projects\design-intelligence-library\references\www.coffee-tech.com`

Inventário completo nesta pasta (sem subpastas além de `images/`):

| Arquivo | Tipo | Tamanho approx. | Uso na auditoria |
|---------|------|-----------------|------------------|
| `videos.mp4` | Screencast desktop H.264 1600×900 @60fps, **~67,7s**, áudio AAC | ~147 MB | Única gravação/vídeo CoffeeTech; analisado início→fim |
| `images\tela 0.png` | Still / captura longa da Home | ~1,6 MB | Mapa de seções Home |
| `images\products.png` | Still catálogo | ~0,5 MB | Grid + filtros |
| `images\tela-product-1.png` | Still PDP | ~1,4 MB | Página individual |
| `images\technology-page.png` | Still institucional | ~1,0 MB | Página Technology |
| `images\tela-efficiency.png` | Still institucional | ~0,7 MB | Página Efficiency |
| `images\sustentability.png` | Still institucional | ~0,5 MB | Página Sustainability |
| `images\tela-contactus.png` | Still contato | ~0,5 MB | Contato / CTA |

- **Vídeos:** apenas `videos.mp4` (não há outros `.mp4`/`.webm`/gravações nesta pasta).  
- **HTML/CSS/análise:** ausentes nesta pasta (diferente de outras refs da library).  
- **Evidências de trabalho** (frames ffmpeg, cópias de estudo): só em `docs/part-2-1-audit-evidence/` (gitignored) — **não** são assets do produto.

### Vídeo `videos.mp4` — timestamps (início → fim)

Duração medida: **67,686 s**. Interações descritas pelo conteúdo dos frames; durations CSS só quando confirmadas no live (DevTools).

| Início–fim | Cena / padrão | Gatilho / interação | Trajetória / motion (observado) | Adaptar? |
|------------|---------------|---------------------|----------------------------------|----------|
| 0:00–0:02 | Intro escura; botão “Rotate”; barra laranja inferior; hint de modelo 3D | Entrada / idle | Progress bar; UI mínima | **Rejeitar** 3D/rotate no piaui |
| 0:02–0:05 | About: foto founder + assinatura + texto; marquee tipográfico oversized | Scroll / transição de seção | Marquee horizontal (“beyond your expectations”); cursor follower (dot) | Adaptar assimetria + escala tipográfica; **rejeitar** cursor e marquee infinito como default |
| 0:05–0:07 | Specialty tiles + CTA “See all products”; categorias Coffee/Cocoa/Nuts em cards foto | Scroll / hover | Hover círculo “Enter” / blur no card | Adaptar hierarquia mídia→label; **rejeitar** hover “Enter” circular |
| 0:07–0:12 | Rota Products: header + grid; hover “Enter” no tile | Navegação de rota + hover | Troca de página; overlay circular no hover | Adaptar header/CTA; rejeitar overlay Enter |
| 0:12–0:18 | Catálogo: H1 “Products”; filtros underline (`All` ativo); grid 3 col; tags outline; dropdown idioma | Filtro / scroll / UI | Underline ativo; densidade baixa | **Usar (adaptar)** estrutura de catálogo |
| 0:18–0:24 | PDP hero escuro: nome laranja, pills, máquina centrada, setas carrossel | Transição catálogo→PDP / carousel | Fade para fundo preto; produto protagonista | Adaptar hierarquia PDP; carrossel só se houver fotos reais |
| 0:24–0:30 | Bloco “[ Product Details ]” tipográfico; fade da imagem no preto | Scroll | Gradiente imagem→fundo; tags outline | Adaptar labels + tipografia; sem fake render |
| 0:28–0:35 | Features: máquina + hotspots + cards accent | Hover/seleção feature | Card ativo em cor accent; hotspot dots | Adaptar assimetria; **rejeitar** hotspots sem asset real |
| 0:35–0:42 | “Technology Features” / “More Features”: marquee nome produto; carrossel de fotos macro; “Show All” | Drag/click carrossel + hover Enter | Slide horizontal; setas outline | **Rejeitar** carrossel como padrão Home |
| 0:42–0:48 | Grid “show all” features + CTA sticky “Interested? / Get a price quote” | Hover CTA | CTA terracotta fixo canto | Adaptar CTA único sticky (WhatsApp) em PDP |
| 0:48–0:54 | Testimonials: número grande (`03`), setas, quote | Click setas depoimento | Troca de slide tipográfico | Adaptar número editorial; não obrigatório |
| 0:52–1:00 | `[ Specifications ]` + `[ FAQ ]` accordions (`+`) | Expand/collapse | Lista com divisores finos | **Adaptar** para PDP futura |
| 1:00–1:07 | Footer preto: marquee “Get in touch”; colunas; back-to-top; hover underline social | Scroll fim / hover | Marquee; underline Instagram | Adaptar contraste footer; **rejeitar** marquee obrigatório |

**Resumo motion (vídeo + DevTools live):** header `top 0.3s` / `background`+`padding 0.5s`; logos opacity `0.5s`; botões filled até `0.6s` com `cubic-bezier(0.6, 0.5, 0, 1)`; nav `clip-path` ~`0.6s`; cursor circle `0.3s` — **rejeitar**.

### Outras refs na library (contexto; não CoffeeTech)

Raiz library: `C:\Users\Administrator\Projects\design-intelligence-library`

| Caminho | Conteúdo | Decisão piaui |
|---------|----------|---------------|
| `patterns/{motion,heroes,sections,navigation}.md` | Padrões consolidados | Adaptar seletivo |
| `rules/design-rules.md` | Regras tipografia/cor/layout/motion | Usar |
| `references/bridgebio.com/` | Hero full-bleed, reveal sóbrio | Adaptar |
| `references/wolverineworldwide.com/` | Catálogo produto físico | Adaptar seletivo |
| `references/db-longbow.webflow.io/` | Tom patrimonial possível | Adaptar seletivo |
| `references/aventuradentalarts.com/`, `persepolis.getty.edu/`, `lavadental.lv/`, `sacron.noenergyupgrades/` | Motion premiado / hijack / drift | Em geral **rejeitar** |

### Outras refs — seleção enxuta

| Ref | Decisão | Por quê |
|-----|---------|---------|
| CoffeeTech (caminho canônico acima) | **Usar (adaptar)** | Melhor paralelo: máquinas de alto valor + catálogo + editorial |
| BridgeBio | **Adaptar** | Hero estrutural; scroll reveal sóbrio |
| Wolverine | **Adaptar seletivo** | Produto físico sem marketplace genérico |
| Longbow | **Adaptar seletivo** | Tom patrimonial se o material confirmar |
| Persepolis / Aventura pin-scrub | **Rejeitar** | Scroll hijack prejudica filtros/conversão |
| Cursor follower / 3D rotate / Lottie preloader | **Rejeitar** | Sem propósito no funil piaui |

---

## 4. Padrões selecionados

1. **Alternância full-bleed claro/escuro** (não fileira infinita de cards brancos).
2. **Fotografia real como protagonista nos anúncios** — covers/PDP só com fotos do admin; Home sem depender de mídia paga/IA.
3. **Filtros como tipografia/linha**, não FilterBar-card isolado.
4. **Card mínimo** — mídia + título + metadata; outline tags.
5. **Assimetria editorial** em Home (split / 60-40) e seletor de segmentos full-bleed.
6. **Uma ação dominante por zona** (CTA).
7. **Header sticky com compactação discreta** (padding/fundo), sem teatro.
8. **Scroll reveal leve** (opacity + translateY curto) uma vez por seção — opcional.
9. **Syne display / Figtree funcional** com escala contrastada.
10. **Prova de confiança tipográfica** (CRECI, WhatsApp, presença local) sem grid de ícones genéricos.

---

## 5. Padrões rejeitados

1. Cursor custom / follower.
2. Parallax agressivo, scroll hijack, pin-scrub de landing premiada.
3. Autoplay de carrossel na Home.
4. Clone visual CoffeeTech (bege+terracotta+Inter).
5. Marketplace genérico (preço gritando, filtros densos tipo OLX).
6. Tema “fazendinha” rústico (madeira, ícones de galinha, serifas country).
7. Dashboard look (muitos badges, chips, bordas coloridas laterais em tudo).
8. Gradientes hero previsíveis + logo como “produto”.
9. Cards brancos repetidos com a mesma sombra em todas as seções.
10. Três CTAs equivalentes no first viewport.
11. Ícones Lucide/genéricos em fileira de benefícios.
12. Animar todo texto / delays longos / motion só para “parecer premium”.
13. IA ou stock como se fosse foto do anúncio.
14. Dependência de mídia paga/IA para a Home funcionar.

---

## 6. Direção visual recomendada (única)

**Nome de trabalho:** *Campo técnico* — agro + máquinas + patrimônio rural + confiança de negociação alta, com clareza para leigo e identidade do Piauí. Fotografia manda; UI serve.

### Layout

| Token conceitual | Direção |
|------------------|---------|
| Grid | 12 colunas desktop; gutters 24px (mobile 16) |
| Largura | Conteúdo `min(1120px, 100% - 2rem)`; editorial narrow ~720px; full-bleed para foto/fundos |
| Seções full-width | Hero, seletor de segmentos, prova/CTA, faixas de catálogo intro |
| Editoriais | Sobre, como funciona — texto estreito + mídia assimétrica |
| Assimetrias | Alternar lado da foto a cada seção narrativa |
| Fundos | `paper` / `paper-elevated` suave / `ink` / foto full-bleed — **sem** gradiente diagonal de template |
| Divisores | Linha `border-line` fina ou mudança de fundo; evitar caixas |
| Foto × conteúdo | Em hero/segmentos, foto ≥ 55% do bloco; em cards, mídia ≥ 60% da altura do card |

### Fotografia e mídia (política 2.1B)

Ver também **§11 Estratégia de mídia**.

| Contexto | Fonte permitida | Tratamento |
|----------|-----------------|------------|
| Catálogo + PDP | **Somente** fotos reais cadastradas pelo administrador | Crop consistente; aspect máquina ~4/3 ou 16/10; imóvel mais panorâmico |
| Home (obrigatório) | Layout, tipografia, cor, motion CSS; destaques com covers reais **se** existirem | Funciona 100% sem stock, sem IA, sem mídia paga |
| Institucional (Sobre, prova, slots) | Placeholder local / composição gráfica / slot substituível | Nunca IA fingindo máquina/imóvel anunciado |
| Hero futuro (opcional) | Vídeo editorial gerado **apenas** como atmosfera (não como anúncio) | Poster estático; fallback mobile; `prefers-reduced-motion`; lazy/preload cuidadoso |
| Placeholders temporários | SVG/CSS locais claramente rotulados (“Imagem demonstrativa” / “Sem foto”) | Distintos por segmento; **sem** logo como “foto do produto” |
| Sobreposições | Overlay só para legibilidade | Sem badges flutuantes no hero |

### Tipografia

| Uso | Família | Notas |
|-----|---------|-------|
| Display / títulos de seção | Syne | 1 display dominante por viewport; tracking tight |
| Corpo, nav, forms | Figtree | ≥16px corpo; line-height 1.5–1.7 |
| Metadata / specs | Figtree medium/small | Uppercase sparingly; tabular nums para área/ano |
| Números de prova | Syne | CRECI e métricas com peso tipográfico, não card |

### Componentes (alvo 2.1B)

| Componente | Direção |
|------------|---------|
| Header | Marca forte; links enxutos; 1 CTA WhatsApp; scrolled: fundo sólido + padding ↓ |
| Hero | Full-bleed foto; Syne display; 1 frase; 1–2 CTAs |
| Seletor segmentos | Duas metades fotográficas clicáveis (não twin cards) |
| Cards | Mídia-first; sem sombra estática; hover: leve translate/opacity da imagem |
| FilterBar | Faixa flat / chips / underline; sticky opcional sob header |
| CTA | Bloco full-bleed ink ou foto; um botão |
| Footer | Editorial curto + contatos + CRECI |
| Paginação | Tipográfica + botões outline |
| Empty | Mensagem + reset filtros; sem ilustração clipart |
| PDP futura | Galeria dominante + specs accordion + WhatsApp contextual |

---

## 7. Plano por rota

### Home `/`

| Seção | Permanece | Muda | Remove | Full-width? | Motion | Mídia necessária? |
|-------|-----------|------|--------|-------------|--------|-------------------|
| Header | Estrutura links/a11y | Presença tipográfica + scrolled | — | sim (barra) | compactação | Não (logo atual OK) |
| Hero | Mensagem + CTAs (reduzidos) | Composição tipográfica/gráfica full-bleed; slot opcional vídeo editorial futuro | Caixa do logo; gradiente template; 3º CTA igual | **sim** | entrada fade/slide curto | **Não** obrigatória — layout+tipo+CSS; vídeo editorial só depois, com poster/fallback |
| Segmentos | Intenção 2 caminhos | Metades tipográficas/cor; opcional cover real de 1 anúncio | Twin cards + chips | **sim** | hover sutil | **Não** obrigatória; pode usar 1 cover real se houver |
| Destaques | Dados de listings | Hierarquia (1+strip ou 3 col) | Grid 4 marketplace | container | reveal leve | **Sim** — covers reais dos anúncios; senão placeholder rotulado |
| Prova confiança | CRECI/contato | Bloco tipográfico | Grid de ícones | opcional | — | **Não** (slot substituível futuro) |
| Funcionamento | 3 passos | Lista editorial numerada | 3 cards boxed | container/narrow | — | **Não** |
| Sobre | Texto base | Split tipográfico + **slot** mídia | Bloco fraco centrado | assimétrico | — | Slot substituível; placeholder local até foto do cliente |
| CTA | WhatsApp | Atmosfera tipográfica/ink | Competição de botões | **sim** | focus/hover CTA | **Não** |
| Footer | Contatos | Hierarquia editorial | Link farm | sim | — | **Não** |

### `/maquinas`

- **Cabeçalho:** breadcrumb discreto + H1 Syne grande + 1 linha (**sem** foto stock/IA).
- **Intro:** faixa tipográfica ou fundo diferenciado; slot opcional para mídia institucional depois.
- **Filtros:** linha/chips integrados; contador tipográfico; sort à direita.
- **Grid:** 1 / 2 / 3 colunas; cards mídia-first com **fotos reais do admin**; placeholder rotulado se ausente.
- **Estados / paginação / mobile:** como antes; filtros colapsáveis no mobile.

### `/fazendas-sitios`

- Mesmo sistema; aspect mais panorâmico; metadata (área, município, tipo).
- Só fotos reais do anúncio; nunca IA como se fosse a propriedade.
- Evitar tema rústico; CRECI visível.

---

## 8. Plano de componentes (Parte 2.1B)

| Arquivo | Componente | Ação | Motivo | Impacto | Risco | Dependências | Prioridade |
|---------|------------|------|--------|---------|-------|--------------|------------|
| `app/page.tsx` | Home sections | **refinar / dividir** | Composição genérica | Alto visual | Médio (layout) | layout/tipo; slots mídia | P0 |
| `components/site/site-header.tsx` | SiteHeader | **refinar** | Personalidade + scrolled | Médio | Baixo (a11y) | — | P1 |
| `components/site/site-footer.tsx` | SiteFooter | **refinar** | Assinatura editorial | Médio | Baixo | — | P2 |
| `components/ui/card.tsx` | Card* | **refinar** | Remover look boxed | Alto | Médio (todas listagens) | — | P0 |
| `components/listings/listing-card.tsx` | ListingCard | **refinar** | Menos badges; mídia = foto real ou placeholder rotulado | Alto | Baixo | card.tsx; covers admin | P0 |
| `components/ui/filter-bar.tsx` | FilterBar | **refinar / dividir** | Integrar ao catálogo | Alto | Médio (forms) | machine/rural filters | P0 |
| `components/listings/machine-filters.tsx` | MachineFilters* | **refinar** | Visual da barra | Alto | Baixo | FilterBar | P0 |
| `components/listings/rural-filters.tsx` | RuralFilters* | **refinar** | Idem | Alto | Baixo | FilterBar | P0 |
| `components/ui/category-badge.tsx` | CategoryBadge | **refinar** | Outline / menos fill | Médio | Baixo | — | P1 |
| `components/ui/status-badge.tsx` | StatusBadge | **refinar** | Uso parcimonioso | Médio | Baixo | — | P1 |
| `components/listings/catalog-pagination.tsx` | CatalogPagination | **refinar** | Alinhar ao sistema | Baixo | Baixo | — | P2 |
| `components/ui/button.tsx` | Button | **reutilizar** | Já tem tokens motion | — | — | — | — |
| `app/globals.css` | tokens | **refinar** | Extender motion/spacing se preciso | Médio | Médio | MOTION-SYSTEM | P1 |
| `data/site-content.ts` | copy | **refinar** só se layout exigir | Não nesta 2.1A | — | copy review | P2 |
| Novo: `components/home/hero.tsx` etc. | seções | **criar** se page.tsx inchada | Manutenibilidade + slot mídia | Org | Baixo | sem asset externo | P1 |
| Novo: placeholder / media-slot | institucionais | **criar** | Slots substituíveis | Médio | Baixo | política §11 | P1 |
| `app/maquinas/(list)/page.tsx` | layout catálogo | **refinar** | Cabeçalho + integração filtros | Alto | Baixo | FilterBar | P0 |
| `app/fazendas-sitios/(list)/page.tsx` | idem | **refinar** | Diferenciação sutil | Alto | Baixo | — | P0 |
| Design system demo | — | **reutilizar** | Validar tokens | — | — | — | P2 |

**Não remover** camada de listings/queries. **Não** refatorar App Router sem ganho visual. **Não** instalar geradores de mídia nem copiar assets CoffeeTech.

---

## 9. Estratégia de mídia (Parte 2.1B)

Decisões fechadas para o redesign futuro. Esta auditoria **não** gera, baixa nem embute mídia externa.

### Regras

1. **Catálogos e páginas individuais** usam exclusivamente fotos reais cadastradas pelo administrador.
2. **Imagens geradas por IA nunca** representam máquina ou imóvel anunciado como se fossem reais.
3. A **Home deve funcionar completamente** sem mídia paga e sem mídia gerada por IA.
4. Áreas **institucionais** têm **slots substituíveis** para futuras fotos ou vídeos do cliente.
5. Enquanto não houver mídia definitiva: **placeholders locais**, composições gráficas e imagens demonstrativas **claramente identificadas**.
6. Um **vídeo gerado futuro** só como elemento **editorial** (preferência: hero), com poster estático, fallback mobile, `prefers-reduced-motion` e carregamento otimizado — nunca como prova do anúncio.
7. Não instalar ferramentas de geração; não bloquear 2.1B por falta de assets do cliente.

### O que precisa de mídia personalizada vs. o que resolve só com layout

| Área | Precisa mídia personalizada? | Resolução na 2.1B sem asset do cliente |
|------|------------------------------|----------------------------------------|
| Hero Home | Não (obrigatório) | Tipografia Syne, fundo ink/paper, gradiente controlado ou composição geométrica, motion CSS; slot opcional |
| Seletor segmentos | Não | Duas metades tipográficas + cor machine/rural; opcional 1 cover real se listing existir |
| Destaques Home | Sim, se houver anúncios | Covers reais do admin; senão empty/placeholder rotulado |
| Como funciona / prova / CTA / footer | Não | Layout + tipografia + CRECI/WhatsApp |
| Sobre | Slot sim; conteúdo não bloqueia | Placeholder local + slot `data-media-slot="about"` |
| Intro catálogo `/maquinas` e `/fazendas-sitios` | Não | H1 + linha + filtros; sem banner stock |
| Cards / grid catálogo | **Sim** (fotos do anúncio) | Placeholder “Sem foto” / demonstrativo rotulado até upload admin |
| PDP futura | **Sim** (galeria real) | Mesma regra; sem IA “fingindo” o bem |
| Vídeo hero editorial | Opcional futuro | Não na 2.1B inicial; especificar contrato de slot apenas |

### Proibições explícitas

- Copiar frames, stills ou vídeo de `C:\Users\Administrator\Projects\design-intelligence-library\references\www.coffee-tech.com` para `site/public` ou qualquer path versionado do piaui.
- Usar stock pago como se fosse inventário.
- Usar IA como foto de listing.

---

## 10. Pendências técnicas controladas

- Regenerar tipos: `npx supabase gen types typescript --project-id wksfxxmvnkydqqetlmig > src/types/database.ts` (requer `SUPABASE_ACCESS_TOKEN` — não bloqueia esta auditoria; não inventar shapes).
- Uploads reais de covers no Storage (admin) — melhoram catálogo/destaques; **não** bloqueiam Home tipográfica.
- Evidências em `docs/part-2-1-audit-evidence/` (gitignored) — não commitadas.
- Vídeo editorial do hero — fora do escopo até o cliente fornecer; só slot + spec.

---

## 11. Confirmações desta etapa

- Redesign de interface: **não implementado**.
- Única mudança de código antes do checkpoint: retorno de foco do menu mobile.
- Após checkpoint: apenas documentação + evidências ignoradas.
- Nenhum commit após `f56a40f` nesta auditoria (verificar `git status` no relatório).
- Adendo CoffeeTech: inventário e REFERENCE-MAP apontam só ao caminho canônico absoluto.
- Estratégia de mídia 2.1B documentada; nenhuma mídia gerada ou copiada.