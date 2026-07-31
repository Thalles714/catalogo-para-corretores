# Modelo de Dados — Listings, Máquinas e Imóveis

**Parte 0A** · 2026-07-18 · Planejamento (implementação SQL na Parte 0B).

Idioma: **nomes de tabelas/colunas em inglês**; UI em português.

---

## 1. Diagrama relacional

```mermaid
erDiagram
  profiles ||--o{ listings : creates
  categories ||--o{ listings : classifies
  brands ||--o{ machine_details : brands
  listings ||--o| machine_details : "1:1 if machine"
  listings ||--o| rural_property_details : "1:1 if rural"
  listings ||--o{ listing_photos : has

  profiles {
    uuid id PK
    text role
    timestamptz created_at
  }

  categories {
    uuid id PK
    text slug UK
    text name
    text listing_type
    int sort_order
    boolean is_active
  }

  brands {
    uuid id PK
    text slug UK
    text name
    boolean is_active
  }

  listings {
    uuid id PK
    text listing_type
    text title
    text slug UK
    text description
    bigint price_cents
    text city
    text state
    text publication_status
    text commercial_status
    boolean is_featured
    uuid category_id FK
    uuid created_by FK
    timestamptz published_at
    timestamptz created_at
    timestamptz updated_at
  }

  machine_details {
    uuid listing_id PK_FK
    uuid brand_id FK
    text model
    int year
    int usage_hours
    int power_hp
    text traction
    text condition
    jsonb extra_specs
  }

  rural_property_details {
    uuid listing_id PK_FK
    text property_type
    numeric area_hectares
    boolean has_water
    boolean has_energy
    text improvements
    int distance_to_city_km
    text region_label
    jsonb extra_features
  }

  listing_photos {
    uuid id PK
    uuid listing_id FK
    text storage_path
    int position
    boolean is_cover
    text alt_text
    timestamptz created_at
  }
```

---

## 2. Enums / checks

### `listing_type`
- `machine`
- `rural_property`

### `publication_status` (visibilidade)
- `draft` — não público
- `published` — indexável conforme regras
- `archived` — não público

### `commercial_status` (negócio)
- `available`
- `reserved`
- `sold`

**Separação obrigatória:** publicação ≠ status comercial.

Norma completa (catálogo, busca, sitemap, SEO): **`STATUS-BEHAVIOR.md`**.

### Comportamento público (resumo)

| publication | commercial | Listagem | Detalhe por URL |
|-------------|------------|----------|-----------------|
| published | available | Sim | Sim |
| published | reserved | Sim (badge) | Sim |
| published | sold | **Não** (padrão); fora do sitemap; detalhe `noindex` | Sim (“Vendido”) |
| draft / archived | * | Não | 404 |

---

## 3. Tabelas

### `profiles`
- `id uuid PK` → `auth.users.id` ON DELETE CASCADE  
- `role user_role NOT NULL DEFAULT 'user'` (`user` | `admin`)  
- `created_at`, `updated_at`  
- Trigger `handle_new_user`: cria profile `user` (nunca admin).  
- Função `is_admin()` — ver migração 201 e `ADMIN-BOOTSTRAP.md`.

**Implementação SQL:** `site/supabase/migrations/` (0B.2). Integridade de tipo máquina/imóvel via triggers `enforce_listing_detail_type` / `enforce_listing_type_change`.

### `categories`
- Editáveis no admin.
- `listing_type` indica se a categoria serve máquinas, imóveis ou (se necessário) ambos — preferir **uma categoria = um tipo** para simplificar filtros.
- `slug` único; `sort_order`; `is_active`.

### `brands`
- Só para máquinas.
- `slug` único; `name`; `is_active`.

### `listings` (dados comuns)
Campos mínimos:

| Campo | Tipo | Notas |
|-------|------|--------|
| id | uuid | PK default `gen_random_uuid()` |
| listing_type | text/enum | machine \| rural_property |
| title | text | |
| slug | text | **UNIQUE**, estável |
| description | text | |
| price_cents | bigint NULL | sem float; NULL = “Consulte o valor” |
| city | text | |
| state | char(2) | default `PI` quando aplicável |
| publication_status | enum | |
| commercial_status | enum | |
| is_featured | boolean | default false |
| category_id | uuid NULL FK | |
| published_at | timestamptz NULL | setado ao publicar |
| created_by | uuid NULL FK profiles | |
| created_at / updated_at | timestamptz | `updated_at` via trigger |

**Checks:**
- `price_cents IS NULL OR price_cents >= 0`
- coerência opcional: se `listing_type = machine` deve existir linha em `machine_details` (enforce na app + constraint/trigger na 0B).

### `machine_details` (1:1)
- `listing_id` PK/FK → listings ON DELETE CASCADE  
- `brand_id` FK brands  
- `model`, `year`, `usage_hours` NULL, `power_hp` NULL  
- `traction` (ex.: `4x2`, `4x4`, `unknown`)  
- `condition` (ex.: `used`, `refurbished`, `like_new`)  
- `extra_specs jsonb` — **somente** specs não usadas em filtro/SEO  

### `rural_property_details` (1:1)
- `listing_id` PK/FK CASCADE  
- `property_type` (farm, homestead, smallholding, other — mapear labels PT na UI)  
- `area_hectares numeric(12,2)`  
- `has_water`, `has_energy` boolean  
- `improvements` text  
- `distance_to_city_km` int NULL  
- `region_label` text NULL (região além de city)  
- `extra_features jsonb` — não essencial a filtros  

### `listing_photos`
- `listing_id` FK CASCADE  
- `storage_path` text NOT NULL  
- `position` int NOT NULL  
- `is_cover` boolean  
- `alt_text` text  
- **UNIQUE (listing_id, position)**  
- No máximo uma capa por listing (partial unique index `WHERE is_cover` ou enforce na app + trigger).

---

## 4. Índices sugeridos

```text
listings (slug) UNIQUE
listings (publication_status, listing_type, commercial_status)
listings (is_featured) WHERE publication_status = 'published'
listings (city)
listings (published_at DESC)
listings (price_cents) WHERE price_cents IS NOT NULL
machine_details (brand_id)
machine_details (year)
rural_property_details (property_type)
rural_property_details (area_hectares)
listing_photos (listing_id, position)
```

Campos de filtro/ordenação/SEO = **colunas tipadas**, não JSONB.

---

## 5. Slug

- Gerado a partir do título (+ tipo/ano quando útil).
- Validado e **único** no servidor.
- Não reutilizar slug de item arquivado sem decisão explícita (preferir manter histórico; novos itens recebem sufixo `-2` se colidir).

---

## 6. Preço

- Armazenar em **centavos** (`bigint`).
- Exibir BRL na UI; nunca `float`/`double` para dinheiro.
- Oferta em JSON-LD só quando `price_cents` presente e item não sold (ou com availability correta) — detalhe na Parte 3.

---

## 7. Exclusão e Storage

```mermaid
flowchart LR
  A[Admin confirma exclusão] --> B[Server Action]
  B --> C[Listar listing_photos.storage_path]
  C --> D[Delete objects no Storage]
  D --> E[DELETE listing CASCADE fotos/detalhes]
  E --> F[Se falha Storage: log + não silenciar órfão]
```

- FK `ON DELETE CASCADE` nas tabelas filhas.
- Remoção de arquivos é **explícita** na aplicação (Storage não cascateia sozinho).
- Soft-delete via `archived` é o caminho padrão; hard-delete só com confirmação reforçada (Parte 4).

---

## 8. Seeds

- Apenas `supabase/seed.sql` / ambiente local.
- Marcar registros demo (ex.: prefixo de slug `demo-` ou coluna `is_demo`) para remoção fácil.
- **Nunca** rodar seed fictício em production.

---

## 9. Mapeamento a partir do legado PHP

| PHP (`produtos`) | Novo modelo |
|------------------|-------------|
| nome, slug, marca, modelo, tipo, ano | listings + machine_details + brands/categories |
| preco DECIMAL | price_cents |
| ativo | publication_status (mapear) |
| destaque | is_featured |
| especificacoes JSON | tipados + extra_specs |
| produto_imagens | listing_photos |
| — | rural_property_* (novo) |
| — | commercial_status (novo) |

Migração de dados PHP → Supabase é **opcional e posterior**; não bloqueia 0B.
