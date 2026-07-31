# Comportamento de status (publicação × comercial)

**Parte 0A.1** · 2026-07-18 · Norma de produto para Partes 2–7.

Dois eixos independentes:

- **`publication_status`:** `draft` | `published` | `archived`  
- **`commercial_status`:** `available` | `reserved` | `sold`

---

## 1. Matriz canônica

Legenda: **Catálogo** = listagens Home/destaques/`/maquinas`/`/fazendas-sitios` (filtro padrão). **Detalhe** = `/…/[slug]`. **Busca** = mesmos critérios do catálogo (search params). **Sitemap** = `app/sitemap.ts`. **Indexação** = intenção de robots/metadata.

| publication | commercial | Catálogo | Detalhe | Busca/filtros | Sitemap | SEO / metadata |
|-------------|------------|----------|---------|---------------|---------|----------------|
| draft | * | Não | **404** | Não | Não | Não indexar |
| archived | * | Não | **404** | Não | Não | Não indexar |
| published | available | **Sim** | Sim (CTA ativo) | Sim | **Sim** | Indexar; Offer available |
| published | reserved | **Sim** + badge Reservado | Sim (CTA “consultar”; sem linguagem de estoque livre) | Sim (filtro reserved) | **Sim** | Indexar; disponibilidade reserved/limited se schema permitir; senão omitir claim falso |
| published | sold | **Não** (padrão) | **Sim** + badge/aviso Vendido; sem CTA de compra/disponibilidade; relacionados preferem available | Só se filtro explícito `commercial=sold` (opcional; default off) | **Não** (padrão) | `noindex` **ou** indexável com clear “Vendido” — **padrão adotado: noindex,follow** no detalhe sold para não competir com ativos; canonical próprio |

### Padrões adotados (fechados nesta parte)

1. **Vendidos** não entram na listagem principal nem no sitemap, mas **permanecem acessíveis por URL** enquanto `publication_status = published`.  
2. **Arquivados** e **rascunhos** deixam de ser públicos (404).  
3. Filtro padrão de catálogo: `commercial_status IN ('available','reserved')`.  
4. Query `?status=sold` (ou equivalente) pode existir no admin preview; no público, só se produto explicitamente quiser — **default: não listar sold**.

### Implementação Parte 2 (código)

- Helpers: `src/lib/listings/public-filters.ts` + queries em `queries.ts`.  
- Filtro público `status` aceita apenas `available` \| `reserved` (valores inválidos, incl. `sold`, são ignorados).  
- Home featured: + `is_featured = true`.  
- Detalhe completo sold/draft: Parte 3 (stubs atuais não indexam e não simulam sold).

---

## 2. Detalhamento por eixo

### publication_status

| Valor | Significado | Público |
|-------|-------------|---------|
| draft | Em edição | Invisível; 404 |
| published | Liberado para URL canônica | Conforme commercial |
| archived | Fora de linha sem hard-delete | Invisível; 404; fora do sitemap |

### commercial_status

| Valor | Listagem (se published) | Detalhe |
|-------|-------------------------|---------|
| available | Sim | CTA WhatsApp “tenho interesse” |
| reserved | Sim + badge | CTA consulta; copy sem “disponível imediatamente” |
| sold | Não | Aviso Vendido; WhatsApp genérico/relacionados ok; sem “reserve já” |

---

## 3. Home, LPs e relacionados

| Superfície | Regra |
|------------|--------|
| Destaques Home | `published` + `available|reserved` + `is_featured` |
| LPs | Preferir `available`; reserved opcional; nunca sold |
| Relacionados no detalhe | Excluir self; preferir `available`; se item atual é sold, priorizar available da mesma categoria/região |
| Admin | Vê todos os publication/commercial |

---

## 4. SEO (complemento)

- Draft/archived: não entram em sitemap; detalhe 404.  
- Published+available/reserved: sitemap + metadata completa + JSON-LD com dados **visíveis**.  
- Published+sold: página existe; **noindex,follow**; fora do sitemap; JSON-LD sem Offer “InStock”.  
- Nunca inventar preço/disponibilidade no schema.

Detalhes de implementação: Partes 3 e 6 (`docs/SEO.md` futuro).

---

## 5. Transições típicas (admin)

```text
draft + available → published + available     (publicar)
published + available → published + reserved  (reservar)
published + available|reserved → published + sold  (vender)
published + * → draft                         (despublicar)
published|draft + * → archived                (arquivar)
archived → draft                              (reabrir para editar; republicar explícito)
```

Hard-delete: só com confirmação reforçada (Parte 4), independente dos status.
