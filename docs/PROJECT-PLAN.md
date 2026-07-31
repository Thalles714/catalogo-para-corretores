# Plano do Projeto — Catálogo Agrícola e Imóveis Rurais (v3)

Documento da **Parte 0A** (auditoria e planejamento). Sem código de aplicação nesta etapa.

**Data:** 2026-07-18  
**Nome público provisório:** Imóveis Rurais — CRECI 0000/UF — Demonstração · Fazendas | Sítios | Máquinas Agrícolas  
**WhatsApp:** (00) 00000-0000  
**Instagram:** @catalogorural.demo

---

## 1. Estado atual da pasta `piaui`

| Item | Situação |
|------|----------|
| Git na raiz | **Não inicializado** (`fatal: not a git repository`) |
| `site/` | **Já contém implementação PHP completa** (não Next.js) |
| `package.json` / lockfile Next | **Ausentes** em `site/` e na raiz |
| Design tokens | `design-tokens.css` + `design-system.html` na **raiz** (não em `design-reference/`) |
| Logos | `logo/logo1.PNG`, `logo/logo2.PNG` |
| Fotos reais | `fotos-reais/` (ex.: `fazenda-vendida-1.png`) — material parcial |
| Prompt v3 | `prompts-cursor-piaui-tratores-v3-melhorado.md` |
| Material do curso | `C:\Users\Administrator\Projects\materiais-cursor-curso-gratuito` (`prd.md`, `security.md`) |

### O que existe em `site/` (legado PHP)

Implementação funcional para **Hostgator / cPanel**:

- Público: `public/index.php`, `catalogo.php`, `produto.php`
- Admin: login, CRUD de produtos, exclusão, upload
- Stack: PHP 8+, MySQL (schema em `docs/schema.mysql.sql`) e/ou SQLite local (`data/piaui.sqlite`)
- CSS próprio com tokens; JS vanilla
- Escopo atual: **somente máquinas** (tratores/implementos) — **sem imóveis rurais**, **sem CRECI**, **sem dual catalog**
- Documentação interna: `site/docs/PLANO-DO-PROJETO.md`, `security.md`, `ADMIN.md`

### Riscos de sobrescrever trabalho anterior

1. **Alto:** executar `create-next-app` dentro de `site/` apagaria ou misturaria o PHP existente.
2. **Alto:** `site/includes/config.local.php` existe e está no `.gitignore` do PHP — não versionar; não copiar segredos para o app Next.
3. **Médio:** seeds/placeholders e uploads locais podem ser confundidos com dados de produção.
4. **Médio:** branding “PIAUÍ TRATORES” nas logos vs. nome público provisório com CRECI — conflito de comunicação a resolver com o cliente.
5. **Baixo:** pasta `docs/` na raiz é nova; `site/docs/` permanece como histórico do legado.

**Decisão de preservação (obrigatória na Parte 0B):**

1. Mover/renomear o legado para `legacy/php-hostgator/` (ou equivalente) **antes** de criar o app Next.
2. Inicializar Next.js App Router em `site/` **vazio** (ou em pasta acordada), sem sobrescrever arquivos PHP.
3. Não apagar o legado sem checkpoint/backup explícito.

---

## 2. Objetivos do produto (v3)

1. Catálogo público **indexável** (máquinas usadas + imóveis rurais).
2. Conversão para **WhatsApp** (sem checkout).
3. Landing pages para **Google Ads** e **Instagram**.
4. Painel simples para leigo: cadastrar, editar, publicar, reservar, vender, arquivar, destacar.
5. Integração posterior: GTM, GA4, Google Ads, Meta Pixel.

---

## 3. Stack contratada (v3) vs. legado

| Camada | Legado PHP | Stack v3 (a implementar) |
|--------|------------|---------------------------|
| Host | Hostgator compartilhada | **Vercel** |
| App | PHP + HTML/CSS/JS | **Next.js App Router + TypeScript + Tailwind** |
| Banco | MySQL / SQLite | **Supabase (PostgreSQL)** |
| Auth | Sessão PHP + bcrypt/argon2 | **Supabase Auth SSR** (`@supabase/ssr`) |
| Storage | filesystem + `.htaccess` | **Supabase Storage** |
| Admin authz | sessão admin única | **RBAC admin ≠ authenticated** + RLS |

O material do curso (React/Vite + Supabase) inspira princípios de segurança; a stack de produto é a **contratada na v3**, não Hostgator.

Reaproveitar do legado **conceitos**, não código: campos de máquina, fluxo WhatsApp, UX de admin leigo, placeholders e seeds como referência de conteúdo fictício.

---

## 4. Análise das logos (insumo Parte 1)

| Arquivo | Uso |
|---------|-----|
| `logo1.PNG` | Colorida: trator verde + arcos verde/laranja; “PIAUÍ” laranja; “TRATORES” verde |
| `logo2.PNG` | Monocromática branca + arco laranja (fundos escuros) |

**Direção visual:** moderno-industrial, limpo; eixo **verde florestal + laranja/âmbar + neutros**.  
**Não** copiar paleta do design system de café (`design-tokens.css` é só metodologia).

**Tensão de marca:** logos dizem “PIAUÍ TRATORES”; briefing v3 inclui imóveis + CRECI. Registrar em `CONTENT-PENDING.md`.

---

## 5. Referências UX (sem copiar)

- [Popagro — tratores](https://www.popagro.com.br/produtos/maquinas-agricolas/tratores): clareza de detalhe de produto.
- [MF Rural — busca trator MA](https://www.mfrural.com.br/busca/trator/estado/maranhao): filtros e listagem.

---

## 6. Roadmap das partes

| Parte | Entrega | Gate |
|-------|---------|------|
| **0A** | Auditoria + docs (este conjunto) | Aprovação humana |
| **0B** | Next.js base, Supabase, migrações, authz, estrutura | lint/typecheck/build |
| **1** | Design system + componentes + `/design-system` | A11y + build |
| **2** | Home + `/maquinas` + `/fazendas-sitios` | Filtros em URL |
| **3** | Detalhe + SEO + JSON-LD | 404 draft/archived |
| **4** | Admin CRUD completo + upload | RLS testada |
| **5** | LPs + camada de eventos | Sem prova social inventada |
| **6** | SEO técnico, GTM, performance | Auditoria real |
| **7** | Segurança, QA, deploy, manual | Matriz de aceite |

**Regra:** não avançar sem critérios de aceite da etapa atual. Checkpoint/commit antes de cada parte.

---

## 7. Critérios de sucesso

1. Google indexa catálogos e detalhes publicados.
2. Visitante chega ao WhatsApp com contexto do item/LP.
3. Cliente leigo opera o painel sem jargão.
4. Admin autenticado sem papel admin **não** escreve (app + RLS).
5. Nenhum segredo no client ou no repositório.
6. CRECI exibido apenas como `CRECI 0000/UF — Demonstração` até validação humana.

---

## 8. Checklist pré-Parte 0B

- [ ] Aprovar este plano e a arquitetura em `ARCHITECTURE.md`
- [ ] Backup/cópia do legado PHP (ou `git init` + commit)
- [ ] Confirmar acesso Supabase (ou trabalhar só com migrações locais)
- [ ] Confirmar conta GitHub/Vercel
- [ ] Confirmar administrador inicial
- [ ] Não avançar para código sem aprovação explícita da 0A
