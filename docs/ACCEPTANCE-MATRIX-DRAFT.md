# Matriz de aceite (rascunho) — pré-fechamento comercial

**Atualizado:** 2026-07-26  
**Status:** rascunho operacional — **não** substitui a matriz formal da oficial Parte 7.  
**Fontes:** `SENIOR-PLAYBOOK.md`, `DEMO-COMERCIAL-CHECKLIST.md`, Blocos 5.2 · 1–8.

Uso: validar o produto **antes** do fechamento (sem LPs/Ads/GTM/deploy produção).

---

## Como marcar

| Símbolo | Significado |
|---------|-------------|
| ✅ | Evidência recente (teste automatizado ou demo manual OK) |
| 🟡 | Parcial / depende de ambiente local |
| ⬜ | Pendente ou só após fechamento |

---

## A. Site público

| # | Critério | Evidência sugerida | Status |
|---|----------|--------------------|--------|
| A1 | Home carrega; hero com até 2 banners ou placeholder limpo | Manual / `test:home-highlights` | ✅ |
| A2 | Catálogo máquinas: grade, filtros URL, sem drafts | `/maquinas` · `test:catalog-*` | ✅ |
| A3 | Catálogo fazendas/sítios idem | `/fazendas-sitios` | ✅ |
| A4 | Detalhe: galeria, preço/local, WhatsApp com contexto | `test:detail` · `test:contact` | ✅ |
| A5 | Draft/archived → 404; sold → fora do catálogo/sitemap, detalhe noindex | `STATUS-BEHAVIOR.md` + queries | ✅ |
| A6 | Mobile legível (home + 1 lista + 1 detalhe) | Demo checklist | 🟡 |
| A7 | `sitemap.xml` / `robots.txt` públicos coerentes | `/sitemap.xml` · `/robots.txt` | ✅ (prep) |

---

## B. Painel admin (operador)

| # | Critério | Evidência sugerida | Status |
|---|----------|--------------------|--------|
| B1 | Não autenticado → `/login` | `test:app-gate` | ✅ |
| B2 | Dashboard com totais reais | `test:admin` | ✅ |
| B3 | CRUD máquinas/imóveis (criar, editar, publicar/despublicar, arquivar) | `test:admin-crud` | ✅ |
| B4 | Fotos: upload, capa, ordem, delete seguro; publish exige foto | scripts `test:listing-photo-*` / gate | ✅ |
| B5 | Conflito de versão: aviso + recarregar (CRUD + mídia) | Bloco 8 · `test:admin-crud` | ✅ |
| B6 | Destaques: 2 slots, imagem própria, agenda, trocar os dois | `test:home-highlights` | ✅ |
| B7 | Contato empresa + override no anúncio | `test:contact` · `/admin/contato` | ✅ |
| B8 | Usuários: papéis; editor sem Contato/Usuários/Destaques; último admin protegido | `test:db-users` · `/admin/usuarios` | ✅ |

---

## C. Segurança / qualidade (prep)

| # | Critério | Evidência sugerida | Status |
|---|----------|--------------------|--------|
| C1 | Sem `service_role` em Client Components | `test:admin` assert | ✅ |
| C2 | `lint` 0 erros; `typecheck` OK; `build` OK | npm scripts | ✅ |
| C3 | Checklist segurança prep documentado | `SECURITY-PREP-CHECKLIST.md` | ✅ |
| C4 | CSP/headers produção; audit deps; deploy Vercel | Oficial Parte 7 | ⬜ |
| C5 | GTM único + eventos mapeados | Oficial Parte 6 (esqueleto dataLayer já no código) | 🟡 |

---

## D. Fora do escopo até fechamento

- Landing pages de Ads / Instagram (oficial Parte 5)
- Container GTM + pixels (oficial Parte 6)
- Produção com inventário real do cliente + manual com screenshots finais (oficial Parte 7)
- Domínio canônico definitivo (`NEXT_PUBLIC_APP_URL`)

---

## Suíte QA registrada (2026-07-26)

| Comando | Resultado |
|---------|-----------|
| `npm run lint` | 0 errors (9 warnings em smokes) |
| `npm run typecheck` | OK |
| `npm run build` | OK (fix: split `users-types` fora de server-only) |
| `test:admin` / `test:admin-crud` / `test:contact` / `test:home-highlights` / `test:db-users` | PASS |
| `test:app-gate` | PASS com app em `:3000` |
