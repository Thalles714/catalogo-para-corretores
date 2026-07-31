# Design system — Parte 1

**Data:** 2026-07-18  
**Rota de revisão:** `/design-system` (`robots: noindex`)

## Direção

- Paleta das logos: verde `#005400`, laranja `#FCA830` (não café / não creme+terracota).
- Tipografia: **Syne** (display) + **Inter** (corpo/UI). Ambos SIL OFL 1.1. Redesign visual 2026-07 (norte Coffee-Tech; sai do “tudo Inter”).
- Superfícies: paper campo `#EEF2EE` (não branco puro); CTA conversão = laranja `#FCA830`.
- Segmentos: acento sutil `machine` (verde) vs `rural` (âmbar) no card/badge — uma marca só.
- Motion discreto e fluido; `prefers-reduced-motion` respeitado.

## Tokens

Definidos em `src/app/globals.css` (`:root` + `@theme inline`): cores semânticas, tipografia fluida, espaçamento, container, radius, sombras, easing/duração, estados.

## Componentes (`src/components/ui/`)

| Componente | Variantes / notas |
|------------|-------------------|
| `Button` | primary, secondary, ghost, danger · sm/md/lg · loading |
| `WhatsAppButton` | usa só `lib/whatsapp.ts` |
| `Card` | `machine` \| `rural-property` |
| `StatusBadge` | available / reserved / sold |
| `CategoryBadge` | label + tipo |
| `Input` `Textarea` `Select` `Checkbox` `FieldLabel` `FieldError` | |
| `FilterBar` | shell de filtros |
| `EmptyState` `LoadingState` `ErrorState` | |
| `ConfirmDialog` | `<dialog>` nativo, teclado/Esc |

## WhatsApp

`lib/whatsapp.ts`: normaliza dígitos, mensagem com título/URL/slug, fallback fictício `5500000000000` se env vazia.

## Aceite

- [x] Tokens (sem valores arbitrários repetidos nos componentes)
- [x] WhatsApp centralizado
- [x] `/design-system` noindex
- [ ] Revisão visual humana em 320 / 375 / 768 / 1440
- Lint / typecheck / build — ver commit da Parte 1
