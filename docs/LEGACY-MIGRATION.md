# Migração do legado PHP → Supabase

**Parte 0A.1** · 2026-07-18 · Sem execução de migração, move ou deploy nesta etapa.

---

## 1. Inventário do legado (`site/`)

### 1.1 Estrutura de pastas

```text
site/
├── admin/                 # Painel (login, lista, form, exclusão)
│   └── includes/          # header/footer do admin
├── assets/
│   ├── css/               # tokens, base, components, layout, admin
│   ├── img/               # logos + products/*.svg (placeholders)
│   └── js/                # config, main, admin
├── data/
│   ├── piaui.sqlite       # banco local ativo (gitignored)
│   └── logs/
├── docs/                  # plano, security, schema MySQL, ADMIN, screenshots
├── includes/              # config, auth, db, CRUD, upload, CSRF
├── public/                # index, catalogo, produto
├── scripts/               # e2e-admin.php
├── uploads/products/      # uploads reais (vazio salvo .htaccess)
├── .gitignore
├── .htaccess
└── router.php             # servidor PHP embutido local
```

### 1.2 Bancos

| Ambiente | Driver | Local / schema |
|----------|--------|----------------|
| Local atual | **SQLite** | `site/data/piaui.sqlite` (32 KB) |
| Produção Hostgator (previsto) | **MySQL** | `site/docs/schema.mysql.sql` — **não há evidência neste workspace de MySQL remoto populado** |

Tabelas (SQLite e MySQL alinhados):

| Tabela | Papel |
|--------|--------|
| `usuarios_admin` | Login do painel (usuário + password_hash) |
| `login_tentativas` | Rate limit / auditoria de login |
| `produtos` | Catálogo de máquinas |
| `produto_imagens` | Fotos / referências de asset |

**Não existem** tabelas de imóveis rurais, categorias editáveis, marcas normalizadas, `publication_status` ou `commercial_status`.

### 1.3 Campos de `produtos`

| Campo | Tipo (SQLite / MySQL) | Observação |
|-------|----------------------|------------|
| id | INTEGER / INT UNSIGNED | PK |
| slug | TEXT / VARCHAR(180) UNIQUE | `{tipo}-{marca}-{modelo}-{ano}` |
| nome | TEXT / VARCHAR(160) | Título |
| marca | TEXT / VARCHAR(80) | String livre (não FK) |
| modelo | TEXT / VARCHAR(80) | |
| tipo | TEXT / VARCHAR(40) | `trator`, `implemento`, `colheitadeira`, `outro` |
| ano | INTEGER / SMALLINT | |
| condicao | TEXT / VARCHAR(20) | `usado`, `revisado`, `seminovo` |
| preco | REAL / DECIMAL(12,2) NULL | NULL = consulte |
| specs_resumo | TEXT / VARCHAR(160) | Resumo curto no card |
| destaque | INTEGER / TINYINT | 0/1 |
| descricao | TEXT | |
| especificacoes | TEXT JSON / JSON | chave→valor livre |
| ativo | INTEGER / TINYINT | 1 = público; 0 = oculto |
| criado_em | TEXT / DATETIME | |
| atualizado_em | TEXT / DATETIME | |

### 1.4 Campos de `produto_imagens`

| Campo | Observação |
|-------|------------|
| produto_id | FK |
| arquivo | Upload: nome hex; seed: `asset:products/….svg` |
| ordem | Ordenação |
| alt | Presente; seeds vazios |

### 1.5 Quantidade aproximada de registros (SQLite local, 2026-07-18)

| Tabela | Count | Nota |
|--------|------:|------|
| produtos | **6** | Todos `ativo=1`; dados de demonstração |
| produto_imagens | **15** | 100% prefixo `asset:` (SVG placeholder) |
| usuarios_admin | **1** | usuário `admin` (hash presente; senha não documentada aqui) |
| login_tentativas | **4** | Tentativas locais |
| uploads reais em `uploads/products/` | **0** | Só `.htaccess` |

Fonte espelho: `includes/products-data.php` (6 itens seed) e `install-db.php`.

### 1.6 Imagens — localização e padrão

| Tipo | Caminho | Padrão |
|------|---------|--------|
| Placeholders seed | `assets/img/products/placeholder-*.svg` | Referenciados no DB como `asset:products/...` |
| Upload admin | `uploads/products/{32hex}.{jpg\|png\|webp}` | MIME real via `finfo` + `getimagesize`; máx. **5 MB** |
| Logos | `assets/img/logo-color.png`, `logo-white.png` | Cópias das logos do cliente |
| URL pública upload | `/uploads/products/{arquivo}` | |
| URL asset | `/assets/img/...` | |

**Nenhuma foto real de produto** no banco local. Pasta `fotos-reais/` na raiz do monorepo é material externo, não ligada ao CRUD PHP.

### 1.7 CRUD atual (admin)

| Ação | Arquivo / fluxo |
|------|-----------------|
| Login | `admin/login.php` → `auth_attempt_login` (sessão PHP, CSRF, rate limit) |
| Lista + busca | `admin/index.php` → `products_admin_list` |
| Criar / editar | `admin/produto-form.php` → validate → `product_create` / `product_update` |
| Upload | `upload_product_images` (JPG/PNG/WebP, magic MIME, nome aleatório) |
| Remover fotos | IDs no form → delete DB + `upload_delete_file` |
| Excluir produto | `admin/produto-excluir.php` → `product_delete` (DB + arquivos) |
| Logout | `admin/logout.php` |
| E2E | `scripts/e2e-admin.php` |

Público: só `ativo = 1`. Sem reserved/sold/archived. Sem imóveis.

Slug: `product_build_slug(tipo, marca, modelo, ano)` com sufixo `-2`, `-3` se colidir.

### 1.8 Configuração e dados sensíveis

| Arquivo | Sensível? | Versionado? |
|---------|-----------|-------------|
| `includes/config.local.php` | **Sim** — driver DB, `mysql_pass`, paths, limites | **Não** (no `.gitignore` do site) |
| `includes/config.local.example.php` | Não (placeholders) | Sim |
| `includes/config.php` | Placeholders WhatsApp/contato (não o número real do briefing) | Sim |
| `data/piaui.sqlite` | **Sim** — produtos + hash admin + IPs de login | **Não** (gitignored) |
| `docs/ADMIN.md` | Antes: risco de senha em texto claro — **sanitizado no checkpoint** | Sim (sem credenciais) |
| `uploads/products/*` | Possíveis fotos | gitignored |
| `data/logs/` | Logs | gitignored |

**Não lidos/copiados para esta documentação:** valores de `mysql_pass` nem `password_hash`.

**Acesso remoto:** neste workspace **não** há confirmação de MySQL Hostgator, Supabase, Vercel ou GitHub configurados.

---

## 2. O que pode ser migrado

| Candidato | Migrável? | Comentário |
|-----------|-----------|------------|
| 6 produtos demo do SQLite | Tecnicamente sim; **não recomendado para produção** | Conteúdo fictício + SVG |
| Schema / regras de negócio de máquinas | Sim (como referência) | Informa o modelo novo |
| Marcas distintas nos seeds | Sim como seed de `brands` | John Deere, MF, NH, Baldan, Valtra, Case IH |
| Tipos → categories | Sim | trator, implemento, colheitadeira, outro |
| Specs tipáveis (potência, horas, tração) | Parcial | Extrair de `especificacoes` quando chaves conhecidas |
| Uploads reais | Só se existirem em outro ambiente | Pasta local vazia |
| usuarios_admin / senhas | **Não** | Novo Auth Supabase; não reutilizar hash PHP |
| login_tentativas | **Não** | Irrelevante no novo sistema |
| Imóveis / CRECI | N/A | Não existem no legado |
| products-data.php | Referência de copy demo | Só ambiente local |

---

## 3. Mapeamento de campos → modelo Supabase

### 3.1 `produtos` → `listings` + `machine_details`

| Legado | Novo | Transformação |
|--------|------|----------------|
| id | — / `legacy_product_id` opcional | Não reutilizar INT como PK UUID; guardar mapeamento se migrar |
| slug | listings.slug | Manter se único; prefixar `demo-` se for seed |
| nome | listings.title | Direto |
| descricao | listings.description | Direto |
| preco | listings.price_cents | `NULL` → NULL; senão `round(preco * 100)` → bigint |
| — | listings.city / state | **Sem origem** → default provisório `PI` + cidade pendente |
| ativo=1 | publication_status=`published` | |
| ativo=0 | publication_status=`draft` (ou archived se política assim definir) | Legado não distingue draft/archived |
| — | commercial_status | **Sem origem** → default `available` |
| destaque | listings.is_featured | bool |
| criado_em | listings.created_at | parse datetime |
| atualizado_em | listings.updated_at | |
| — | listings.listing_type | sempre `machine` |
| — | listings.published_at | = created_at se ativo=1 |
| marca | brands.name + machine_details.brand_id | Upsert brand por slugify(marca) |
| modelo | machine_details.model | |
| ano | machine_details.year | |
| condicao | machine_details.condition | Map: usado→used, revisado→refurbished, seminovo→like_new |
| tipo | categories (listing_type=machine) | slug = tipo |
| specs_resumo | opcional em description ou descartar | UI nova pode montar resumo |
| especificacoes | tipados + extra_specs | Ver §3.3 |

### 3.2 `produto_imagens` → `listing_photos`

| Legado | Novo | Transformação |
|--------|------|----------------|
| arquivo `asset:…` | — | **Não migrar para Storage** (SVG demo); regenerar placeholders no seed Next ou omitir |
| arquivo upload hex | storage_path | Upload para bucket `listing-images/{listing_uuid}/{uuid}.ext` |
| ordem | position | |
| ordem 0 | is_cover=true | Demais false |
| alt | alt_text | Fallback descritivo se vazio |

### 3.3 Extração de `especificacoes` (heurística)

| Chave típica no seed | Coluna tipada | Destino se não casar |
|----------------------|---------------|----------------------|
| Potência / cv | power_hp | extra_specs |
| Horas de uso | usage_hours | extra_specs |
| Tração | traction | extra_specs |
| demais | — | extra_specs jsonb |

### 3.4 Campos / conceitos sem correspondência no legado

- `rural_property_details` e todo o catálogo de imóveis  
- `publication_status` tri-estado e `commercial_status`  
- `profiles` / RBAC Supabase  
- `created_by`  
- CRECI em UI  
- city/region estruturados (legado não filtra cidade)  
- categorias/marcas como tabelas editáveis (legado: constantes + string)

### 3.5 Sem correspondência no novo modelo (descartar na migração)

- `usuarios_admin`, `password_hash`, sessões PHP  
- `login_tentativas`  
- `specs_resumo` como coluna obrigatória (opcional derivar)  
- Referências `asset:*.svg` como “fotos de produto”

---

## 4. Tratamentos especiais

### Slugs
- Preservar slug legado se migrar item real e não houver colisão.  
- Seeds: prefixo `demo-` + slug original.  
- Colisão: sufixo `-2`, `-3` (igual legado).  
- Tabela de mapeamento `legacy_id → new_uuid` durante import (arquivo JSON ou tabela staging).

### Preços
- `DECIMAL/float` legado → `price_cents = (int) round(preco * 100)`.  
- Validar não-negativo; NULL permanece NULL.

### Status
- Só existe `ativo`. Mapear: `1 → published + available`; `0 → draft + available` (revisar manualmente antes de publicar de novo).  
- Não inferir `sold`/`reserved`/`archived` automaticamente.

### Categorias e marcas
- Derivar sets distintos de `tipo` e `marca` dos produtos migrados/seeds.  
- Criar linhas em `categories` / `brands` antes dos listings.  
- Deduplicar por `slug` normalizado (lowercase, sem acento).

### Imagens
- Uploads reais: validar MIME de novo no import; re-upload com UUID; não confiar no nome legado além da extensão comprovada.  
- `asset:` SVG: pular ou substituir por seed controlado do Next.  
- Ordem 0 = capa.

---

## 5. Evitar duplicados

1. Import idempotente: chave natural `legacy_product_id` ou `slug` em staging.  
2. Antes de insert: `SELECT` por slug; skip ou update explícito.  
3. Brands/categories: upsert por slug.  
4. Não rodar seed PHP e seed Supabase no mesmo ambiente de produção.  
5. Marcar importados com `is_demo` ou slug `demo-*` quando origem for `products-data.php`.

---

## 6. Plano de rollback

| Fase | Ação |
|------|------|
| Antes | Backup ZIP do `site/` + cópia de `piaui.sqlite` + export SQL se MySQL existir |
| Git | Checkpoint (ver `CHECKPOINT-PROCEDURE.md`) com legado em `legacy/php-hostgator/` |
| Durante import Supabase | Transação / batch com log; falha → delete dos UUIDs do batch + objetos Storage criados |
| Depois | Se produção Next ruim: reapontar DNS/hosting ao PHP legado (enquanto mantido); ou restore backup Vercel + DB |
| Dados | Nunca dropar legado até aceite da 0B+ e conteúdo real no novo sistema |

---

## 7. Decisão recomendada: recadastro manual vs migração automática

### Recomendação para o estado **atual deste workspace**

**Recadastro manual no admin novo (ou seed controlado só em local), sem pipeline automático para produção.**

Justificativa:
1. Apenas **6 registros demo**, todos fictícios.  
2. **Zero uploads reais**; imagens são SVG placeholder.  
3. Modelo novo exige campos/status que o legado não tem (imóveis, commercial_status, city).  
4. Custo de um ETL idempotente supera o benefício.  
5. Auth admin **não** deve ser migrada.

### Quando reconsiderar migração automática

- Existir MySQL Hostgator com **produtos reais** e fotos em `uploads/`.  
- Volume > ~20 itens ou necessidade de preservar URLs/slugs já indexados.

Nesse caso: script one-shot (CLI Node ou SQL staging) lendo export CSV/SQL + pasta de imagens, com dry-run e mapeamento documentado nesta seção.

### Ações que dependem de humano

- Confirmar se há banco Hostgator além do SQLite local.  
- Aprovar descarte dos 6 demos ou promoção a `demo-*` só em staging.  
- Fornecer fotos e dados reais de máquinas/imóveis.  
- Aprovar execução do checkpoint Git (ainda **não** executado).

---

## 8. Relação com Partes seguintes

| Parte | Uso deste doc |
|-------|----------------|
| Checkpoint (aprovação) | Preservar legado intacto |
| 0B | Schema novo; sem import obrigatório |
| 4 | Admin CRUD; recadastro manual |
| 7 | Decidir aposentadoria do PHP |
