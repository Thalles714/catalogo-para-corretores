# Arquitetura — Next.js App Router + Supabase + Vercel

**Parte 0A** · 2026-07-18 · Sem código de aplicação.

---

## 1. Visão geral

```mermaid
flowchart TB
  subgraph clients [Clientes]
    Browser[Browser público]
    AdminUI[Painel /admin]
  end

  subgraph vercel [Vercel]
    Next[Next.js App Router]
    Proxy[proxy.ts — refresh sessão + redirect otimista]
    RSC[Server Components / Server Actions]
    RH[Route Handlers]
  end

  subgraph supabase [Supabase]
    Auth[Auth]
    PG[(PostgreSQL + RLS)]
    Storage[Storage bucket listing-images]
  end

  Browser --> Next
  AdminUI --> Next
  Next --> Proxy
  Proxy --> RSC
  RSC --> Auth
  RSC --> PG
  RH --> Storage
  AdminUI -.->|somente anon key + cookies| Auth
```

**Princípio:** Server Components por padrão; Client Components só para interação real. Toda mutação valida sessão + papel admin no servidor; RLS é a última barreira.

---

## 2. Destino do código

| Caminho | Papel |
|---------|--------|
| `legacy/php-hostgator/` (após mover) | Arquivo do site PHP atual em `site/` |
| `site/` | App Next.js (Parte 0B) |
| `docs/` | Documentação viva do projeto v3 |
| Raiz: logos, prompts, design de referência | Ativos e briefing — não misturar com `app/` |

---

## 3. Estrutura App Router recomendada

```text
site/
  app/
    (public)/
      layout.tsx
      page.tsx                 # Home
      maquinas/
        page.tsx
        [slug]/page.tsx
      fazendas-sitios/
        page.tsx
        [slug]/page.tsx
      sobre/…
      contato/…
      lp/
        maquinas-usadas/
        fazendas-sitios/
        instagram/
      design-system/          # noindex (Parte 1)
    admin/
      layout.tsx              # exige admin (camada app)
      page.tsx                # dashboard
      machines/…
      rural-properties/…
      categories/…
      brands/…
    login/
      page.tsx
    sitemap.ts                # Prep fechamento; GTM ainda Parte 6
    robots.ts
  proxy.ts                    # Next.js 16+: refresh auth + redirect /admin
  components/
    ui/
    listings/
  lib/
    supabase/                 # browser + server clients
    auth/                     # requireAdmin, isAdmin
    validation/               # Zod schemas
    whatsapp.ts
    tracking/                 # dataLayer helpers (Partes 5–6)
  types/
  supabase/
    migrations/
    seed.sql                  # apenas local/dev
```

Rotas de grupo `(public)` compartilham chrome (header/footer); `/admin` e `/login` ficam fora ou com layouts próprios.

---

## 4. Supabase Auth SSR (estratégia)

Fontes oficiais consultadas em **2026-07-18**:

- [Creating a Supabase client for SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Next.js + Supabase tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs)
- Pacote [`@supabase/ssr`](https://www.npmjs.com/package/@supabase/ssr) (substitui `auth-helpers-nextjs`)
- [Next.js: middleware → proxy](https://nextjs.org/docs/messages/middleware-to-proxy) (Next.js 16+)

### Clientes

1. **Browser:** `createBrowserClient` — só `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. **Server:** `createServerClient` com cookies `getAll` / `setAll` — Server Components, Server Actions, Route Handlers.
3. **Proxy (`proxy.ts`):** refresh de tokens; redirect otimista de `/admin` sem sessão. **Não** é a única defesa.

### Checagens de identidade

- Preferir `getUser()` / `getClaims()` para decisões de segurança.
- Não confiar só em `getSession()` para autorização (objeto local, sem revalidação forte).

### Cadastro público

- **Desabilitado** no Auth (só admin criado manualmente no dashboard / invite).
- Login: e-mail + senha.

---

## 5. Autorização de administrador

**Regra:** `authenticated` ≠ `admin`.

### Mecanismo recomendado (Parte 0B)

1. Tabela `profiles` (1:1 com `auth.users`) com coluna `role` (`admin` | `viewer` ou só `admin`).
2. Função SQL `SECURITY DEFINER` `is_admin()` que lê o `auth.uid()` e verifica `profiles.role = 'admin'`.
3. Políticas RLS de INSERT/UPDATE/DELETE em tabelas de negócio e Storage: `USING (is_admin())` / `WITH CHECK (is_admin())`.
4. Camada app: `requireAdmin()` em Server Actions / DAL — retorna 403 se não admin.
5. Proxy: apenas UX (redirect para `/login`).

### Alternativa aceitável

- Claim em `app_metadata.role = 'admin'` (somente via service role / dashboard), lida com `getClaims()` + espelho em RLS via `auth.jwt()`.

**Não usar:** política genérica “qualquer `authenticated` pode escrever”.

```mermaid
sequenceDiagram
  participant U as Usuário
  participant P as proxy.ts
  participant A as Server Action
  participant R as RLS

  U->>P: GET /admin
  P->>P: getUser (otimista)
  alt sem sessão
    P-->>U: redirect /login
  else com sessão
    P-->>U: permite UI
    U->>A: mutate listing
    A->>A: requireAdmin()
    A->>R: INSERT/UPDATE
    R->>R: is_admin()
    alt não admin
      R-->>A: deny
    else admin
      R-->>A: allow
    end
  end
```

---

## 6. Dados e filtros públicos

- Consultas de catálogo **no servidor**, filtradas por `publication_status = 'published'`.
- Filtros, ordenação e página em **search params** (URLs compartilháveis).
- Índices alinhados aos filtros (ver `DATA-MODEL.md`).
- `sold`: fora da listagem principal por padrão; detalhe acessível se ainda `published`.
- `draft` / `archived`: 404 no público.

---

## 7. Storage de imagens

- Bucket privado ou público com política restrita (detalhe em `SECURITY-PLAN.md`).
- Path gerado pelo sistema: `{listing_id}/{uuid}.{ext}` — nunca o nome original do upload.
- MIME + magic bytes validados no servidor (Parte 4).
- Ao excluir listing/foto: remover objeto do Storage na mesma operação (evitar órfãos).

---

## 8. Conversão e tracking (visão)

| Fase | Escopo |
|------|--------|
| 0B–4 | `lib/whatsapp.ts` + CTAs; sem pixels |
| 5 | dataLayer / eventos padronizados (esqueleto em `lib/tracking/`; LPs ainda pendentes) |
| 6 | GTM único (`NEXT_PUBLIC_GTM_ID`); GA4/Ads/Meta só no GTM |

---

## 9. Ambientes

| Ambiente | Uso |
|----------|-----|
| Local | Next + Supabase local ou projeto remoto de dev; seed fictício |
| Preview (Vercel) | Branch PRs; env próprias |
| Production | Domínio final; sem seeds fictícios |

Variáveis sensíveis: apenas server-side (`SUPABASE_SERVICE_ROLE_KEY` só em scripts/CI de migração — **nunca** no browser nem em Client Components).

---

## 10. O que a Parte 0B NÃO faz

- Home/catálogos completos, CRUD, LPs, GTM, SEO final.
- Criar projeto Supabase remoto sem credenciais autenticadas.
- Apagar o legado PHP sem mover/backup.
