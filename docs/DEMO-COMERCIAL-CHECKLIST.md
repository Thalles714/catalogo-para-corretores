# Checklist rápido — demo comercial (10 minutos)

**Atualizado:** 2026-07-26  
**Uso:** mostrar o produto ao cliente **antes** do fechamento. Sem LPs/Ads/GTM.

Pré-requisito local: app + Supabase locais rodando; login admin conhecido.

---

## 1. Site público (~4 min)

- [ ] **Home** — marca forte; 2 destaques do hero fazem sentido (ou placeholder limpo); sem seções “fantasma”.
- [ ] **Máquinas** — grade com fotos, título → preço → local; abrir 1 anúncio.
- [ ] **Fazendas/sítios** — mesma leitura; abrir 1 anúncio.
- [ ] **Detalhe** — galeria, preço/local, botão WhatsApp com contexto do item.
- [ ] **Mobile** — home + 1 listagem + 1 detalhe (ou DevTools estreito).

## 2. Painel admin (~5 min)

- [ ] Login → **Visão geral** (totais / pendências fazem sentido).
- [ ] **Editar** um anúncio — etapas, autosave, fotos (trocar capa / ordem).
- [ ] **Publicar / despublicar** (ou mostrar rascunho vs publicado no site).
- [ ] **Destaques** — trocar texto ou imagem de 1 slot; Home reflete (se no ar).
- [ ] **Contato** — WhatsApp da empresa; anúncio sem override herda o número.
- [ ] **Usuários** (se houver 2º papel) — editor ≠ admin (editor não vê Contato/Usuários/Destaques).

## 3. Fechar a conversa (~1 min)

Falar com clareza:

1. Catálogo + painel leigo **já operam** (criar, fotos, publicar, contato, destaques, papéis).
2. O que **falta após fechamento**: conteúdo real do cliente → LPs/Ads (Parte 5) → GTM (Parte 6) → produção/manual (Parte 7).
3. Evitar prometer data de Ads sem orçamento e fotos reais.

---

## Atalhos úteis

| O quê | Onde |
|-------|------|
| Site | `/` · `/maquinas` · `/fazendas-sitios` |
| Admin | `/admin` · `/admin/destaques` · `/admin/contato` · `/admin/usuarios` |
| Seed exemplos (local) | `cd site` → `node scripts/seed-example-tractors.mjs` (se credenciais locais ok) |

**Fora desta demo:** landing de Ads, GTM, deploy produção com dados fictícios como se fossem finais.
