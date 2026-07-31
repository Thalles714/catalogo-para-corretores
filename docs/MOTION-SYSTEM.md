# Motion System — piaui (proposta Parte 2.1B)

**Status:** documentação — **não** aplicado no código nesta etapa.  
**Checkpoint de UI atual:** `f56a40f`.  
**Base existente em** `site/src/app/globals.css`: `--duration-fast/base/slow`, `--ease-standard/emphasized` — esta proposta alinha e estende sem obrigar libs novas.

---

## 1. Princípios

1. Motion **informa** (feedback, hierarquia) ou **orienta** (entrada de seção) — nunca decora.
2. Preferir `transform` e `opacity`; evitar animar `width`, `height`, `top`, `left` (exceto header padding controlado e barato).
3. Uma animação por intenção; no máximo poucas simultâneas no viewport.
4. Conteúdo legível imediatamente — motion não atrasa LCP de texto crítico além de ~400ms no hero.
5. Funcionar em dispositivos modestos; degradar para estático sob `prefers-reduced-motion`.
6. Não esconder conteúdo atrás de animação sem fallback; não bloquear clique/scroll.
7. Evitar layout shift: reservar espaço de mídia (`aspect-ratio`); não animar fontes reflow.
8. Filtros de catálogo devem permanecer instantâneos na percepção — motion só em chips/hover, não em “teatro” de grid.

---

## 2. Tokens

| Token | Valor proposto | Uso |
|-------|----------------|-----|
| `--motion-fast` | `150ms` | Hover botão, focus ring fade, chip ativo |
| `--motion-base` | `220ms` | Hover card, CTA, underline filtro |
| `--motion-enter` | `420ms` | Entrada hero / reveal de seção |
| `--ease-standard` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Default (já no DS) |
| `--ease-emphasized` | `cubic-bezier(0.2, 0.9, 0.1, 1)` | Entradas / menu (já no DS) |
| `--motion-distance` | `16px` | `translateY` de entrada (máx. 24px) |
| `--motion-stagger` | `60ms` | Entre filhos (máx. 4 itens → ≤240ms) |
| `--motion-hover-scale` | `1.02` | Imagem dentro de `overflow: hidden` |

**Mapeamento com tokens atuais**

| Atual | Relação |
|-------|---------|
| `--duration-fast: 120ms` | Manter ou subir para 150ms na 2.1B |
| `--duration-base: 200ms` | ≈ `--motion-base` |
| `--duration-slow: 320ms` | Usar para imagem hover; entradas usam `--motion-enter` |

Não instalar Framer Motion / GSAP na 2.1B salvo necessidade demonstrável; CSS + `IntersectionObserver` bastam para o conjunto permitido.

---

## 3. Animações permitidas (lista fechada)

| # | Animação | Gatilho | Propriedades | Duração | Easing | Notas |
|---|----------|---------|--------------|---------|--------|-------|
| 1 | Header compacto | scroll > limiar | `padding`, `background-color`, opcional `box-shadow` | 200–300ms | standard | Discreto; sem esconder nav |
| 2 | Entrada editorial do hero | mount / first paint | `opacity` 0→1, `translateY` distance→0 (headline → linha → CTA stagger) | enter + stagger | emphasized | Total sequência ≤ ~700ms |
| 3 | Revelação de seção | IntersectionObserver once | opacity + translateY | enter | standard | Só seções narrativas Home; **não** cada card do catálogo |
| 4 | Hover/focus card | pointer/focus-visible | imagem `scale(hover-scale)`; borda/opacity | base / slow img | standard | Sem sombra “elevação” agressiva |
| 5 | Transição de filtros | mudança de chip/ativo | underline/background do controle | fast–base | standard | Grid pode fade **opcional** ≤150ms; nunca skeleton demorado |
| 6 | Menu mobile | open/close | painel `translateX` ou opacity; overlay opacity | base–enter | emphasized | Manter a11y/foco já corrigidos |
| 7 | Feedback CTA | hover/active | `background-color`, `scale` ≤1.02 / active 0.99 | fast–base | standard | Já próximo do `Button` atual |

**Fora da lista = proibido na 2.1B** sem nova aprovação.

---

## 4. Gatilhos

| Gatilho | Quando usar | Quando não |
|---------|-------------|------------|
| `mount` | Hero only | Listagens |
| `scroll` (header) | Compactação | Parallax de conteúdo |
| `intersect` (once) | Seções Home | Cards de grid filtrável |
| `hover` / `focus-visible` | Cards, CTAs, filtros | Texto corrido |
| `click` / state | Menu, accordion futuro PDP | — |
| Rota | Remount natural Next | Page fade full-body |

---

## 5. Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  /* Zerar transforms de entrada; manter opacidade instantânea */
  /* Header: mudança de fundo sem transição longa */
  /* Menu: abrir/fechar sem slide; foco permanece correto */
}
```

Regras:

- Entradas → estado final imediato.
- Hovers → mudança de cor/underline OK; scale opcional off.
- Menu → sem animação de trajetória; scroll lock preservado.
- Nunca depender só de motion para indicar estado (chip ativo também por cor/peso/aria).

---

## 6. Performance

- Animar apenas camadas compositáveis (`transform`, `opacity`).
- `will-change` só durante animação curta, se necessário.
- Evitar blur/filter animados.
- Catálogo: **não** stagger de dezenas de cards no filtro.
- Imagens: `object-fit` + aspect fixo; hover scale no `img` interno.
- Testar em CPU throttling; se jank, desligar reveals.

---

## 7. Exemplos por componente

### Header (`SiteHeader`)

- Scroll: fundo `paper` sólido + padding vertical ↓.
- Duração ~220ms, ease standard.
- Reduced: troca de classe sem transition.

### Hero (Home)

- Ordem: eyebrow → title → description → CTAs (stagger 60ms).
- `translateY(16px)` + fade; 420ms emphasized.
- Foto de fundo estática (sem Ken Burns).

### Seletor de segmentos

- Hover: `img` scale 1.02 (320ms); overlay escurece levemente.
- Focus-visible: outline marca; mesmo feedback sem hover.

### ListingCard

- Hover: scale imagem; opcional `translateY(-2px)` no article **ou** só mídia (escolher um).
- Não animar sombra de `0` para `md` como efeito principal.

### FilterBar / chips

- Chip ativo: underline ou fundo em 150–220ms.
- Ao aplicar filtro: conteúdo atualiza via navegação URL; fade opcional do grid ≤150ms.

### Menu mobile

- Overlay fade 220ms; painel slide 300–420ms emphasized.
- Escape/toggle: fechar + **restaurar foco** ao opener (já em `menu-focus.ts`).

### CTA / Button

- Manter padrão atual: hover cor + active scale 0.99; duration base.

### Catálogo (página)

- Sem reveal em massa.
- Loading skeleton existente: `motion-reduce:animate-none` já alinhado.

---

## 8. Relação com referências

Caminho canônico CoffeeTech:  
`C:\Users\Administrator\Projects\design-intelligence-library\references\www.coffee-tech.com`  
(não copiar assets; ver `docs/REFERENCE-MAP.md`).

| Padrão de referência | Decisão |
|----------------------|---------|
| CoffeeTech header `padding/background` 0.3–0.5s | **Adaptar** (mais curto) |
| CoffeeTech `clip-path` nav 0.6s bezier | **Adaptar leve** no menu mobile se couber; não copiar |
| CoffeeTech cursor circle / 3D Rotate / marquee infinito | **Rejeitar** |
| BridgeBio scroll reveal ~0.8s | **Adaptar** mais curto (≤420ms) |
| Persepolis / Aventura pin+scrub | **Rejeitar** |
| Card hover elevate shadow | **Rejeitar** como primário; preferir mídia (foto real) ou tipografia |
| Vídeo editorial no hero (futuro, não CoffeeTech) | **Permitido só** com poster, fallback mobile, reduced motion, lazy; nunca como anúncio |

Detalhes e timestamps: `docs/REFERENCE-MAP.md`.  
Política de mídia Home/catálogo: `docs/PART-2-1-VISUAL-AUDIT.md` §9.

---

## 9. Critério de aceite (futura 2.1B)

- [ ] Tokens documentados espelhados em CSS.
- [ ] Só animações da lista fechada.
- [ ] `prefers-reduced-motion` verificado em hero, header, menu, cards.
- [ ] Filtros `/maquinas` e `/fazendas-sitios` sem delay perceptível.
- [ ] Sem layout shift em hover de card.
- [ ] Nenhuma lib de animação nova sem aprovação.
