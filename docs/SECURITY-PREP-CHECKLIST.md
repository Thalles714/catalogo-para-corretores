# Checklist de segurança — prep (pré Parte 7)

**Atualizado:** 2026-07-26  
**Fonte:** `SECURITY-PLAN.md` · `ARCHITECTURE.md`  
**Escopo:** o que dá para fechar **antes** do deploy de produção e do hardening CSP.  
**Não cobre:** Vercel produção final, CSP completo, auditoria LGPD formal.

Marque na coluna **Prep** o que já vale localmente; **Parte 7** fica para go-live.

---

## 1. Segredos e chaves

| Item | Prep | Parte 7 | Notas |
|------|------|---------|-------|
| `.env*.local` no `.gitignore` | ✅ | — | Não commitá-los |
| `NEXT_PUBLIC_*` só URL/anon (e GTM id futuro) | ✅ | confirmar | Sem service role pública |
| `SUPABASE_SERVICE_ROLE_KEY` só scripts/CI server-side | ✅ | confirmar prod | Nunca em Client Components |
| Assert automatizado: sem `service_role` no client | ✅ | — | `npm run test:admin` |
| `.env.example` sem valores reais | 🟡 | ✅ | Revisar antes do handoff |

---

## 2. Auth e autorização

| Item | Prep | Parte 7 | Notas |
|------|------|---------|-------|
| Cadastro público desabilitado | ✅ | confirmar remoto | Só convite/admin |
| Proxy: `/admin/*` exige sessão | ✅ | — | `test:app-gate` |
| DAL / actions: `requireCatalogManager` / admin gates | ✅ | — | UI ≠ autoridade |
| RLS escrita só admin / funções canônicas | ✅ | smoke remoto | `test:db-*` locais |
| Papéis: editor ≠ admin (nav + server) | ✅ | — | Bloco 7 |
| Último admin não removível | ✅ | — | `admin_set_profile_role` |
| Mensagens de login genéricas | ✅ | — | Sem enumerar e-mails |

---

## 3. Dados públicos e Storage

| Item | Prep | Parte 7 | Notas |
|------|------|---------|-------|
| Catálogo/sitemap só `published` + available/reserved | ✅ | — | `public-filters` + `sitemap.ts` |
| Draft/archived 404 no detalhe | ✅ | — | STATUS-BEHAVIOR |
| Upload: MIME + magic bytes no servidor | ✅ | — | Fase 4.2+ |
| Path Storage UUID; nome original descartado | ✅ | — | STORAGE-PLAN |
| Delete de foto remove objeto (compensação) | ✅ | monitorar órfãos | Fase 4.5 |
| Bucket home-highlights com validação server-side | ✅ | — | Bloco 5/6 |

---

## 4. Superfície Next.js

| Item | Prep | Parte 7 | Notas |
|------|------|---------|-------|
| Server Actions com auth no início | ✅ | amostragem | CRUD + mídia + hero + users |
| Erros genéricos ao client; log interno | 🟡 | ✅ | Revisar mensagens sensíveis |
| Limite body Server Actions (upload 6mb) | ✅ | — | `next.config.ts` |
| Headers de segurança / CSP | ⬜ | ✅ | SECURITY-PLAN §8 |
| `npm audit` / deps sem update cego | ⬜ | ✅ | Documentar exceções |
| Rotas `/internal/*` e `/design-system` noindex / disallow | ✅ | — | `robots.ts` |

---

## 5. Tracking e PII

| Item | Prep | Parte 7 | Notas |
|------|------|---------|-------|
| Sem pixels duplicados no app | ✅ | — | GTM ainda não injetado |
| Esqueleto `dataLayer` sem PII (sem telefone na payload) | ✅ | mapear no GTM | `lib/tracking/*` |
| Consentimento / LGPD | ⬜ | revisão humana | Não declarar conformidade sem jurídico |

---

## 6. Produção (só após fechamento)

- [ ] Env de produção: URL canônica, anon key, **sem** service role no Vercel Runtime do browser
- [ ] Supabase remoto: Auth signup off; RLS igual ao local; Storage policies
- [ ] Sem seeds fictícios como se fossem inventário real
- [ ] Smoke: login admin, publicar 1 item, WhatsApp, destaques
- [ ] CSP/headers + audit deps fechados
- [ ] Manual do operador com screenshots das telas reais

---

## Comandos úteis (local)

```bash
cd site
npm run test:admin          # inclui assert service_role no client
npm run test:app-gate       # app precisa estar em APP_URL (default :3000)
npm run test:db-users
npm run build
```
