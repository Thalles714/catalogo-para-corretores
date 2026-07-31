# Catálogo rural (Next.js) — portfólio demonstrativo

Monorepo de um catálogo público de imóveis rurais e máquinas agrícolas, com painel admin, hero editável e conversão via WhatsApp.

**Live demo:** https://piaui-catalogo.vercel.app/

> Projeto demonstrativo para portfólio. Os nomes, contatos, registros, anúncios e valores apresentados são fictícios.

## Estrutura geral

```text
piaui/
├── site/                      # Aplicação Next.js (App Router)
├── legacy/php-hostgator/      # Legado PHP — somente referência
├── docs/                      # Planos, arquitetura, segurança
├── logo/                      # Logos / marca visual
└── prompts-*.md               # Briefings históricos (sanitizados)
```

## `site/` vs `legacy/php-hostgator/`

| Pasta | Papel |
|-------|--------|
| `site/` | Aplicação moderna (Next.js + TypeScript + Tailwind + Supabase) |
| `legacy/php-hostgator/` | Sistema PHP anterior, **preservado e congelado** |

**Não altere, mova, execute nem refatore arquivos dentro de `legacy/php-hostgator/`.**

## Aplicação (`site/`)

### Instalar

```bash
cd site
npm install
```

### Desenvolvimento

```bash
cd site
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

### Lint, typecheck e build

```bash
cd site
npm run lint
npm run typecheck
npm run build
```

### Variáveis de ambiente

Use `site/.env.example` como modelo. Crie `site/.env.local` localmente (ignorado pelo Git).  
`SUPABASE_SERVICE_ROLE_KEY` nunca deve ir para o client.

Contatos públicos usam placeholders fictícios. Com `DEMO_PORTFOLIO` ativo (padrão neste portfólio), CTAs de WhatsApp/Instagram/tel/mailto mostram aviso e **não** abrem canais reais.

## Segurança

- `.env*`, `.vercel` e credenciais estão no `.gitignore`
- Não commite `.env.local`, service role keys ou dumps com dados reais
