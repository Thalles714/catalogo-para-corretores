# Conteúdo — portfólio demonstrativo

**Atualizado para publicação pública** · 2026-07-31

Este repositório é um **projeto demonstrativo para portfólio**. Nomes, contatos, registros, anúncios e valores são fictícios. Dados canônicos de identidade ficam em `site/src/data/contact.ts` e `site/src/data/site-content.ts`.

---

## 1. Placeholders de demonstração

| Item | Valor | Fonte no código |
|------|-------|-----------------|
| Nome da marca | Imóveis Rurais PI | `contact.brandName` |
| Nome profissional | Corretor Exemplo | `contact.professionalName` |
| Telefone exibido | (00) 00000-0000 | `contact.whatsappDisplay` |
| WhatsApp (wa.me) | 5500000000000 (fictício; CTAs interceptados) | `contact.whatsappDigits` |
| CRECI informado | `CRECI 0000/UF — Demonstração` | `contact.creci` / `creciNumber` |
| Instagram | @catalogorural.demo | `contact.instagramHandle` |
| URL Instagram | https://www.instagram.com/catalogorural.demo/ | `contact.instagramUrl` |
| E-mail | contato@exemplo.com | `contact.email` |
| Área de atuação | Piauí | `contact.areaServed` |
| Segmentos | imóveis rurais; máquinas agrícolas | `contact.segments` |

CTAs de contato (WhatsApp, Instagram, tel, mailto) abrem aviso de demonstração — nenhum contato real é enviado (`DEMO_PORTFOLIO`).

---

## 2. Não inventar como fato comercial

Não afirmar no site público:

- anos de experiência; imóveis vendidos; quantidade de clientes;
- atendimento em todo o Brasil;
- especialização comprovada;
- CNPJ / endereço físico reais;
- métricas de Instagram; depoimentos;
- garantia de negociação; financiamento.

Listings DEMO continuam identificados como DEMO no seed local.

---

## 3. Nomenclatura visual vs pública

| Contexto | Texto | Status |
|----------|-------|--------|
| Arte da logo | Piauí Tratores | Identidade visual da arte |
| Nome público do site | Imóveis Rurais PI | UI |
| Profissional | Corretor Exemplo | Placeholder de portfólio |

---

## 4. Copy pública

Arquivo canônico: `site/src/data/site-content.ts` (+ `contact.ts`, `navigation.ts`).
