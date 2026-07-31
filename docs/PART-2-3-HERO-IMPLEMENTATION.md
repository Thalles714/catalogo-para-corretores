# Parte 2.3 — Hero editorial

**Status:** implementação local (sem commit) — **2.3D vigente**  
**Base:** Parte 2.2 (`74d9bd3`) + iterações 2.3 / 2.3B / 2.3C  

---

## Parte 2.3D — Hero claro (estado atual)

### Motivo (público 35–75 anos)

Direção: **editorial rural contemporâneo, claro e confiável**.

Removidos da Home pública:

- fundo ink / glow / grid tecnológico;
- `HeroTerritoryGraphic` + `InteractiveHeroMedia` (pointer motion);
- stage territorial e qualquer mídia abstrata no hero.

Mantidos:

- composição tipográfica editorial (não o modelo “título + dois botões + vazio”);
- um CTA de conclusão (**Explorar oportunidades** → `/fazendas-sitios`);
- CTAs comerciais na topbar;
- `ButtonSweep` com peso (entrada **640ms** / saída **500ms**, easing `cubic-bezier(0.2, 0.8, 0.2, 1)`).

### Estrutura

1. Meta superior: eyebrow (CRECI) + aside discreto (desktop)  
2. Título Syne em linhas controladas (`displayLines` / `displayLinesCompact` ≤360px)  
3. Banda inferior: descrição + CTA único, separados por divisor fino  

Fundo: `paper` (`#f5f7f5`). Topbar inicial transparente; compactada `bg-paper` + borda discreta.

### Mídia adiados

Imagem, vídeo, 3D, imagem aérea, raio-X / lupa e hotspots **não** foram implementados.  
`InteractiveHeroMedia` / `HeroTerritoryGraphic` permanecem **somente** no Design System (`/design-system`) — não entram no bundle da Home.

Futura mídia dependerá de assets aprovados.

### Reveal (2.3C, aprovado)

Conteúdo visível por padrão; `motion-ready` após mount; IO + fallback de scroll.

### Seções seguintes

Escolha o caminho, destaques, confiança, como funciona, sobre, CTA final e footer **não** foram redesenhados nesta etapa — refinamentos individuais nas próximas partes.

---

## Histórico breve

| Etapa | Foco |
|-------|------|
| 2.3 | Hero editorial + ButtonSweep + topbar CTAs |
| 2.3B | Correção colapso da mídia desktop / pointer |
| 2.3C | Reveal visível por padrão (`motion-ready`) |
| **2.3D** | **Hero claro tipográfico; sweep 640/500; topbar paper** |

### Ideias futuras (não implementadas)

- imagem aérea autorizada / vídeo editorial;
- lente / raio-X após assets e orçamento de performance;
- hotspots — condicionados à aprovação.

**Não** adicionar imagens geradas por IA fingindo propriedade real.
