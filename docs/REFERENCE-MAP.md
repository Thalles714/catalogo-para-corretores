# Reference Map — Parte 2.1A

Mapa de referências analisadas para a direção visual do piaui.  
**Não** inclui cópias de vídeos/assets externos no repositório. Evidências temporárias: `docs/part-2-1-audit-evidence/` (gitignored).

**Legenda decisão:** `usar` = aplicar quase direto (ainda adaptando marca) · `adaptar` = extrair padrão · `rejeitar` = não trazer.

---

## Caminho canônico CoffeeTech (exclusivo)

Todos os stills, gravações e o vídeo CoffeeTech usados nesta auditoria estão **somente** em:

`C:\Users\Administrator\Projects\design-intelligence-library\references\www.coffee-tech.com`

| Relativo ao canônico | Arquivo | Notas |
|----------------------|---------|-------|
| `\` | `videos.mp4` | Único vídeo; screencast ~67,7s; 1600×900; 60fps |
| `\images\` | `tela 0.png` | Home longa |
| `\images\` | `products.png` | Catálogo |
| `\images\` | `tela-product-1.png` | PDP |
| `\images\` | `technology-page.png` | Institucional |
| `\images\` | `tela-efficiency.png` | Institucional |
| `\images\` | `sustentability.png` | Institucional |
| `\images\` | `tela-contactus.png` | Contato |

**Proibido:** copiar esses arquivos para o monorepo piaui ou usá-los como assets de produção.

---

## Tabela principal

| Referência | Caminho ou URL | Arquivo / vídeo | Timestamp | Padrão observado | Aplicação possível | Decisão |
|------------|----------------|-----------------|-----------|------------------|--------------------|---------|
| CoffeeTech catalog live | https://www.coffee-tech.com/catalog?filter=all | live + DevTools | — | Filtros underline; H1 enorme; grid 3 col; tags outline | Estrutura de catálogo | adaptar |
| CoffeeTech home live | https://www.coffee-tech.com/ | live | — | Hero tipográfico escuro; CTA único; alternância preto/bege | Ritmo Home (sem copiar mídia) | adaptar |
| CoffeeTech header | live DevTools | `.header` | — | `fixed`; `top 0.3s`; `background 0.5s`; `padding 0.5s` | Header scrolled | adaptar |
| CoffeeTech logos | live | `.logo-bright` / `.logo-dark` | — | Crossfade opacity 0.5s | Opcional sobre ink/foto | adaptar |
| CoffeeTech nav | live | `nav` | — | `clip-path` ~0.6s `cubic-bezier(0.5,0,0,0.99)` | Menu mobile contido | adaptar |
| CoffeeTech buttons | live | `.filled` | — | color/border 0.6s `cubic-bezier(0.6,0.5,0,1)` | CTA (duração menor) | adaptar |
| CoffeeTech cursor | live | `.cursor__circle` | — | transform/background 0.3s follower | — | rejeitar |
| CoffeeTech screencast | `C:\Users\Administrator\Projects\design-intelligence-library\references\www.coffee-tech.com\videos.mp4` | videos.mp4 | 0:00–0:02 | Intro escura; “Rotate” 3D; barra progresso | — | rejeitar |
| CoffeeTech screencast | idem | videos.mp4 | 0:02–0:05 | About assimétrico + marquee tipográfico oversized | Escala tipográfica Home; **sem** marquee obrigatório | adaptar / rejeitar marquee |
| CoffeeTech screencast | idem | videos.mp4 | 0:05–0:07 | Specialty tiles; categorias Coffee/Cocoa/Nuts; “See all” | Densidade card; seletor por label | adaptar |
| CoffeeTech screencast | idem | videos.mp4 | 0:07–0:12 | Products grid; hover circular “Enter” | — | rejeitar hover Enter |
| CoffeeTech screencast | idem | videos.mp4 | 0:12–0:18 | H1 Products; filtros `All` underline; tags outline; idioma | `/maquinas` filtros linha | usar (adaptar) |
| CoffeeTech screencast | idem | videos.mp4 | 0:18–0:24 | PDP hero escuro; nome + pills + máquina; setas | PDP futura (fotos reais) | adaptar |
| CoffeeTech screencast | idem | videos.mp4 | 0:24–0:30 | `[ Product Details ]` tipográfico; fade imagem→preto | Labels editoriais PDP | adaptar |
| CoffeeTech screencast | idem | videos.mp4 | 0:28–0:35 | Features + hotspots + card accent | Assimetria; sem hotspots sem asset | adaptar / rejeitar hotspots |
| CoffeeTech screencast | idem | videos.mp4 | 0:35–0:42 | Carrossel Technology/More Features; Show All | — | rejeitar (Home) |
| CoffeeTech screencast | idem | videos.mp4 | 0:42–0:48 | Grid features + CTA sticky quote | CTA WhatsApp PDP | adaptar |
| CoffeeTech screencast | idem | videos.mp4 | 0:48–0:54 | Testimonials número grande + setas | Prova tipográfica opcional | adaptar |
| CoffeeTech screencast | idem | videos.mp4 | 0:52–1:00 | Specs + FAQ accordion `+` | PDP specs | adaptar |
| CoffeeTech screencast | idem | videos.mp4 | 1:00–1:07 | Footer preto; marquee Get in touch; colunas | Contraste footer; sem marquee obrigatório | adaptar / rejeitar marquee |
| CoffeeTech still home | `...\www.coffee-tech.com\images\tela 0.png` | tela 0.png | — | Home longa seções | Mapa estrutural (não clonar) | adaptar |
| CoffeeTech still products | `...\www.coffee-tech.com\images\products.png` | products.png | — | Catálogo visual | Referência de tile | adaptar |
| CoffeeTech still PDP | `...\www.coffee-tech.com\images\tela-product-1.png` | tela-product-1.png | — | Página produto | PDP futura | adaptar |
| CoffeeTech still tech | `...\www.coffee-tech.com\images\technology-page.png` | technology-page.png | — | Institucional imagem dominante | Slot institucional (não copiar foto) | adaptar |
| CoffeeTech still efficiency | `...\www.coffee-tech.com\images\tela-efficiency.png` | tela-efficiency.png | — | Idem | Slot | adaptar |
| CoffeeTech still sustainability | `...\www.coffee-tech.com\images\sustentability.png` | sustentability.png | — | Editorial claro | Whitespace só | adaptar / rejeitar tema |
| CoffeeTech still contact | `...\www.coffee-tech.com\images\tela-contactus.png` | tela-contactus.png | — | Contato limpo | CTA | adaptar |
| BridgeBio patterns | `C:\Users\Administrator\Projects\design-intelligence-library\patterns\heroes.md` | Hero full-bleed | — | Estrutura hero (piaui: tipografia primeiro) | Hero sem mídia paga | adaptar |
| BridgeBio motion | `...\patterns\motion.md` | Scroll reveal | — | fade+slide once | Reveal Home curto | adaptar |
| Design rules | `...\rules\design-rules.md` | regras | — | Neutro dominante; acento funcional | Sistema piaui | usar |
| Sections / nav patterns | `...\patterns\sections.md`, `navigation.md` | padrões | — | Alternância temática; sticky compacta | Ritmo + header | adaptar |
| Wolverine | `...\references\wolverineworldwide.com\` | pasta | — | Catálogo produto físico | Tom produto | adaptar |
| Longbow | `...\references\db-longbow.webflow.io\` | pasta | — | Possível editorial/imóveis | `/fazendas-sitios` | adaptar |
| Persepolis / Aventura | pastas na library | pin/scrub / hijack | — | Scroll como roteiro | — | rejeitar |
| LAVA / Sacron | pastas na library | clip-path / drift / loaders | — | Motion premiado | — | rejeitar (maioria) |
| piaui atual | `/`, `/maquinas`, `/fazendas-sitios` | código Parte 2 | — | Cards boxed; FilterBar isolada; hero logo | Anti-padrões | rejeitar (como direção) |

---

## Política de mídia (cruzamento com REFERENCE)

| Tipo de mídia na ref | Uso no piaui |
|----------------------|--------------|
| Fotos/renders CoffeeTech | **Nunca** como asset; só padrão de layout |
| Screencast `videos.mp4` | Só estudo (timestamps); não embutir |
| Fotos reais de listings (admin) | **Única** mídia de anúncio em catálogo/PDP/destaques |
| IA gerada como “foto do bem” | **Proibido** |
| Vídeo editorial futuro (hero) | Slot opcional; não bloqueia 2.1B |
| Home sem mídia externa | Layout + tipografia + motion CSS + placeholders rotulados |

Detalhe operacional: `docs/PART-2-1-VISUAL-AUDIT.md` §9.

---

## Frames de evidência (gitignored)

Gerados localmente em `docs/part-2-1-audit-evidence/` a partir do MP4 canônico e screenshots de browser — **não versionar**.

| Arquivo | Origem |
|---------|--------|
| `video-*.jpg`, `v2-*.jpg` | ffmpeg de `...\www.coffee-tech.com\videos.mp4` |
| `ct-catalog-desktop.png` | Screenshot live catalog |
| `ct-stills\*` | Cópias de estudo dos PNGs canônicos (não usar em produção) |

---

## Critério de seleção (resumo)

1. **CoffeeTech (caminho canônico absoluto)** — espinha dorsal de catálogo e ritmo editorial.  
2. **BridgeBio + design-rules** — disciplina de hero/motion sem depender de foto paga.  
3. **Wolverine / Longbow** — apoio seletivo produto físico / patrimônio.

Home do piaui resolve personalidade por **layout, tipografia, cor e motion CSS**; fotografia dos anúncios entra onde o admin enviar.
