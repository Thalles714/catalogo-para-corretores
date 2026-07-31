# Parte 2.4 — Navegação por catálogo e funil comercial

**Status:** implementação local (sem commit)  
**Checkpoint 2.3:** `8c70c1a` — `feat: refine editorial hero and motion experience`

---

## Problema anterior

A Home e a topbar funcionavam como landing institucional:

- “Início / Fazendas / Máquinas / Sobre” competiam na barra;
- o hero empurrava direto para `/fazendas-sitios`;
- “Escolha o caminho” era genérico demais;
- destaques de imóveis e máquinas viviam em seções separadas.

O visitante não lia um **funil de catálogo** claro.

---

## Funil desejado

1. Entender a oferta  
2. Escolher imóveis **ou** máquinas  
3. Escolher categoria  
4. Abrir catálogo filtrado  
5. Ver anúncio  
6. Falar no WhatsApp  

Posicionamento: *“Catálogo de oportunidades rurais com atendimento direto pelo WhatsApp.”*

---

## Topbar simplificada

Desktop: **Logo · Catálogo · Sobre · Como funciona · Ver imóveis · WhatsApp**

- Removidos: Início, Fazendas & Sítios e Máquinas como links soltos  
- Início = clique na logo  
- Sobre → `/#sobre` · Como funciona → `/#como-funciona`

---

## Por que “Catálogo” (não “Produtos”)

O site cobre **imóveis rurais e máquinas**. “Produtos” sugere só equipamentos. “Catálogo” cobre ambos sem jargão de e-commerce.

---

## Mega menu (desktop)

Painel paper sob o header (não modal tecnológico):

- Grupos: Imóveis rurais · Máquinas e equipamentos  
- Links reais com `tipo` / `categoria` já suportados  
- Escape, clique fora, `aria-expanded` / `aria-controls`, foco no painel e retorno ao trigger  
- Animação: opacity + translateY ~320ms; reduced motion = instantâneo  

Machine links resolvem slugs a partir de categorias ativas no banco (fallback `tratores` / `implementos` / `equipamentos-agricolas`).

---

## Mobile

“Catálogo” é o primeiro item do menu; grupos expandem **no mesmo painel** (sem segundo modal). Alvos ≥44px. Escape + focus restore + scroll lock preservados.

---

## Hero

- CTA: **Explorar o catálogo** → `#catalogo`  
- Altura desktop ~62–72vh  
- Sem mídia / imagem / 3D  

---

## Segunda seção (`#catalogo`)

Eyebrow Catálogo · **O que você procura?** · categorias explícitas · imóveis antes de máquinas.

---

## Destaques

Uma seção **Oportunidades em destaque** com tabs acessíveis (imóveis / máquinas). Dados no Server Component; Client só alterna.

---

## IDs estáveis

`#catalogo` · `#como-funciona` · `#sobre` · `#contato`

---

## Testes

`npm run test:catalog-nav` + suite hero/nav/menu-focus/featured/contact/reveal/cn + lint/typecheck/build.

---

## Intactos

Banco, Supabase, migrations, RLS, auth, Storage, queries de listagem, filtros de página, cards, footer visual, Design System base, conteúdo real do cliente.

---

## Pendências

- Refino visual das seções confiança / como funciona / sobre (próximas partes)  
- Assets de mídia no hero (adiados)  
- Parte 3 não iniciada  
