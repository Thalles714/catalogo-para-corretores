# Ambiente — Node, npm, Next.js, Supabase

**Atualizado:** 2026-07-18 (Parte 0B.2)

## Versões

| Camada | Valor | Notas |
|--------|-------|--------|
| Node local (máquina de desenvolvimento) | v24.18.0 | Observado neste workspace |
| Node do projeto (`.nvmrc`) | **22** | Major alvo para alinhamento com LTS comum em deploy |
| `engines.node` | `>=20.9.0` | Mínimo compatível com Next.js 16 |
| `packageManager` | `npm@12.0.1` | Lockfile npm preservado |
| Next.js | 16.2.10 | App Router |
| React | 19.2.4 | |
| `@supabase/supabase-js` | ^2.110.7 | |
| `@supabase/ssr` | ^0.12.3 | |

### Diferença local × mínimo × Vercel

1. **Local atual:** Node 24 funciona para desenvolvimento.  
2. **Requisito mínimo Next 16:** Node ≥ 20.9 (engines).  
3. **Projeto (`.nvmrc`):** major **22** — escolha para consistência LTS; na Vercel selecione a major suportada oficialmente no momento do deploy (não fixar patch sem consultar a documentação Vercel/Next do dia).  
4. **Não** fixamos `22.x.y` exato na Vercel nesta etapa.

Fontes consultadas em 2026-07-18: documentação Next.js (engines / proxy) e pacotes npm `@supabase/ssr` / `create-next-app` 16.2.x.

## Variáveis de ambiente

Copie `site/.env.example` → `site/.env.local` (nunca versionar `.env.local`).

| Variável | Onde | Uso |
|----------|------|-----|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | Chave anon/publishable |
| `NEXT_PUBLIC_APP_URL` | metadata/links | URL canônica futura |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | CTAs | Dígitos com DDI |

### O que **não** vai no app normal

`SUPABASE_SERVICE_ROLE_KEY` **não** é necessária para login, leitura pública, CRUD admin via usuário admin + RLS, nem para Client Components.  
Se no futuro um job CI/SQL one-off precisar dela: somente servidor/CI, sem `NEXT_PUBLIC_`, nunca importada em Client Components. **Não está no `.env.example` desta etapa.**

## Scripts

```bash
cd site
npm install
npm run dev
npm run lint
npm run typecheck
npm run build
```

## Supabase local / remoto

Ver `docs/SUPABASE-SETUP.md`. Neste workstation (0B.2): Docker e CLI global ausentes — migrações entregues; apply e testes RLS **não executados**.
