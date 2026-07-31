# Site — aplicação Next.js

Catálogo público de imóveis rurais e máquinas agrícolas (portfólio demonstrativo).

**Live demo:** https://piaui-catalogo.vercel.app/

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS v4
- Supabase (Auth, Postgres, Storage)
- ESLint

## Scripts

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run typecheck
npm run build
npm start        # após o build
```

## Estrutura

```text
src/app/           # rotas públicas e /admin
src/components/    # UI, home, listings, site chrome
src/data/          # contact + site-content (placeholders de demo)
src/lib/           # queries, whatsapp, demo-portfolio
supabase/          # migrations, seed, testes SQL
```

## Ambiente

Copie `.env.example` para `.env.local`.  
`SUPABASE_SERVICE_ROLE_KEY` é somente server-side — nunca use `NEXT_PUBLIC_` nela.

Contatos no código são fictícios (`Corretor Exemplo`, `CRECI 0000/UF — Demonstração`, etc.). CTAs de contato são interceptados em modo portfólio.

## Nota

O legado PHP em `../legacy/php-hostgator/` é só referência e não deve ser alterado.
