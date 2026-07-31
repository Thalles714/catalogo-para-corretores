# Parte 5.2 — Bloco 2: schema, migrações e políticas

**Escopo:** base aditiva para operações futuras. Este bloco não cria tela, CRUD, upload nem exclusão definitiva.

## Skills aplicadas

- `grill-me`: a auditoria não revelou conflito irreversível de PK, exclusão de dados ou fonte dupla de papel; portanto não houve pergunta artificial.
- `frontend-design`, `revenue-centric-design` e `viral-product-design`: não há redesign; os nomes de entidades, políticas e mensagens operacionais são específicos e de responsabilidade única para reduzir erro de operação.
- `emil-design-eng`: **N/A** — este bloco não altera interface ou motion.

## Decisões

- `profiles.role` continua sendo a única fonte de autorização. O enum agora é `user | editor | admin`; não existe claim, tabela ou cookie paralelo.
- O catálogo já usa a tabela unificada `listings`; o bloco a estende, sem criar tabelas rurais/máquinas duplicadas.
- Arquivar é a exclusão operacional padrão. Não há política `DELETE` para nenhum papel de cliente.
- O hero usa a tabela relacional `home_hero_slots`, em vez de flags contraditórias em `listings`.
- O histórico é append-only e recebe somente eventos pequenos, sem credenciais, tokens, mensagens ou diffs completos.

## Diagrama

```text
auth.users ──1:1── profiles(role)
                     │
                     ├──< listings(version, lifecycle, contact override)
                     │       ├── 0..1 machine_details
                     │       ├── 0..1 rural_property_details
                     │       └──< listing_photos
                     │
                     ├──< home_hero_slots(slot 1|2) >── listings
                     ├── 1── contact_settings(default)
                     └──< admin_activity_log(actor/action/entity)
```

## Migrations e rollback

1. `20260721140000_roles_and_catalog_lifecycle.sql`
   - acrescenta `editor` ao enum de papéis;
   - acrescenta auditoria de ciclo de vida, versão e override de contato em `listings`;
   - cria helpers de papel e validação de publicação.
2. `20260721140100_hero_contact_and_activity.sql`
   - cria contato global, dois slots de hero endereçáveis e histórico;
   - inclui checks e gatilhos de integridade.
3. `20260721140200_block2_rls_and_function_hardening.sql`
   - troca RLS de escrita administrativa pelo modelo Admin/Editor;
   - remove políticas de escrita em Storage até o Bloco 4.

São migrations aditivas. Rollback operacional deve ser feito por uma migration posterior e revisada: primeiro remover dependências/policies, depois tabelas/funções/colunas. Não fazer `db reset` remoto, nem editar migrations já aplicadas. O `ALTER TYPE ... ADD VALUE` é deliberadamente não reversível no PostgreSQL; retirar `editor` exigiria uma migração de enum com troca de tipo, nunca alteração do histórico.

## Entidades e campos

### `profiles`

`role` passa a aceitar `user`, `editor`, `admin`. O trigger de novo usuário continua criando apenas `user`. Não há política que permita alterar `role`.

### `listings`

| Campo | Regra |
| --- | --- |
| `created_by`, `updated_by` | Referência opcional ao perfil do ator; `NULL` quando o dado histórico não informa um ator. |
| `published_at`, `published_by` | Preenchidos ao transicionar para `published`. |
| `archived_at`, `archived_by` | Preenchidos ao arquivar; limpos ao restaurar para draft. |
| `version` | Inteiro `>= 1`, inicia em 1 e aumenta somente em mudança real de negócio. |
| `contact_override_whatsapp_digits` | Telefone E.164 sem `+`, opcional, 10–15 dígitos; substitui o contato global apenas para esse anúncio. |

`publication_status` (`draft`, `published`, `archived`) e `commercial_status` (`available`, `reserved`, `sold`) já existiam e continuam eixos independentes.

### `contact_settings`

Singleton público (`singleton = true`) com `whatsapp_digits`, `updated_at` e `updated_by`. O backfill usa o número já canônico em `src/data/contact.ts`; não altera a fonte atual da UI neste bloco. Admin pode alterar o padrão no futuro; Editor somente poderá usar o override por anúncio. Não há painel de configurações agora.

### `home_hero_slots`

`slot` é PK e só aceita `1` ou `2`; `listing_id` é único, impedindo o mesmo anúncio nos dois lugares. `image_id` é opcional e precisa pertencer à foto do mesmo anúncio. A FK é para o modelo unificado `listings`, porque máquinas e imóveis compartilham o mesmo catálogo.

### `admin_activity_log`

`id`, `actor_id`, enum `action`, `entity_type`, `entity_id`, `metadata` JSON objeto de no máximo 8 KB e `created_at`. Ações disponíveis: criação/edição/publicação/arquivamento/restauração/duplicação/mudança comercial do anúncio, mudança de slot e mudança de contato. `record_admin_activity(...)` é o único caminho previsto para insert por clientes.

## Modelo Admin/Editor

| Capacidade | User | Editor | Admin |
| --- | --- | --- |
| Ler catálogo público | Sim | Sim | Sim |
| Ler drafts/arquivados | Não | Sim | Sim |
| Criar/editar catálogo, detalhes e metadados de foto | Não | Sim | Sim |
| Configurar hero | Não | Não | Sim |
| Alterar contato padrão | Não | Não | Sim |
| Ler histórico | Não | Não | Sim |
| Alterar usuários/papéis | Não | Não pela API deste bloco | Não pela API deste bloco |
| Hard delete / Storage write | Não | Não | Não |

`is_admin()`, `is_editor()`, `can_manage_catalog()` e `can_manage_users()` são `SECURITY DEFINER`, sem argumento de usuário, `STABLE`, com `search_path = public`, privilégios mínimos e execução concedida apenas a `anon`/`authenticated` conforme necessário. Assim não aceitam UUID arbitrário nem criam segunda fonte de verdade.

## Ciclo de vida, publicação e duplicação

- `draft → published`: a base valida título, slug, descrição, cidade, categoria e o detalhe correspondente ao tipo. Foto é propositalmente adiada ao Bloco 4, quando houver upload seguro.
- `published|draft → archived`: remove o anúncio do catálogo, detalhe, busca, sitemap e hero públicos; mantém o registro restaurável.
- `archived → draft`: limpa os metadados de arquivamento; republicação permanece explícita.
- `published + available|reserved → sold`: o detalhe publicado continua existente, mas catálogo/hero normal não o usam.
- Duplicação futura cria `draft`, `version=1`, sem publicação, slot de hero, status `reserved/sold` ou metadados de arquivamento. Não foi criada função de duplicação neste bloco.

## Optimistic locking

O gatilho aumenta `version` quando um campo persistido de negócio muda, sem aumento em update só de timestamp. Contrato obrigatório do Bloco 8:

```text
UPDATE listings
SET ..., version = version + 1  -- realizado pelo gatilho
WHERE id = :id AND version = :expectedVersion
```

Zero linhas atualizadas significa conflito e deve ser apresentado pela futura UI; este bloco não cria interface de conflito.

## Hero

A Home consulta os dois slots persistidos (`home_hero_slots`), ordenados por `slot`. **Mídia do destaque é independente da galeria do anúncio:** a imagem visual vem de `highlight_storage_path` no bucket `home-highlights` (nunca de `listing_photos` / capa). Resolução: imagem própria válida → placeholder da seção → ausência segura. Texto (título, preço, link) pode vir do anúncio associado. RLS só expõe slot cujo anúncio esteja `published` e `available|reserved`. Se o anúncio for despublicado, arquivado ou vendido, o slot continua preservado para operação, some da leitura pública e **não** há auto-preenchimento com featured/recentes — usa placeholder. A coluna legada `image_id` (FK para `listing_photos`) está deprecada no leitor público.

> Atualização (regressão Destaques, Bloco 5 validando): ver `PART-5-2-BLOCK-5-CONTACT-DEFAULT-OVERRIDE.md` §M e migration `20260724180000_home_highlight_media_independence.sql`.

## RLS e Storage

- Público: lê apenas anúncios publicados; detalhes e fotos seguem a publicação. Hero só recebe slots públicos válidos. Contato padrão é público.
- Editor: lê drafts/arquivados e insere/edita catálogo, mas não perfis, papéis, hero global, contato global, histórico ou deletes.
- Admin: inclui hero, contato e leitura do histórico; gestão de usuários e hard delete continuam fora da API.
- Histórico: não tem `INSERT`, `UPDATE` ou `DELETE` por tabela; função validada exige capacidade de catálogo. Apenas admin lê.
- Storage: mantém leitura de pasta de anúncio publicado e remove todas as políticas de escrita. O Bloco 4 deverá adicionar upload server-side com validação de MIME/magic bytes e permissões estritas.
- Nenhum cliente usa `service_role`.

## Backfill

- `version=1` para registros existentes.
- `created_by`, `updated_by`, `published_by`, `archived_by` ficam `NULL` quando o ator histórico é desconhecido; não se inventa usuário.
- `published_at` existente é preservado; não há backfill de timestamp de arquivamento.
- Não são inseridos slots de hero: a Home mantém o fallback e não presume que um destaque existente seja uma escolha editorial.
- `contact_settings` recebe somente o número já definido como canônico no código.
- Seeds DEMO são preservadas; o anúncio published e os detalhes já satisfazem os requisitos de publicação.

## Índices

- `listings(updated_by)` atende auditoria/filtros futuros por responsável.
- `listings(archived_at DESC) WHERE publication_status = 'archived'` atende a fila futura de arquivados sem indexar os ativos.
- Histórico: `(created_at DESC)`, `(entity_type, entity_id, created_at DESC)` e `(actor_id, created_at DESC)` para timeline/admin futuro.

Não foram adicionados índices de texto/trigram, pois as consultas atuais não os justificam.

## Testes e validação

`site/supabase/tests/block2_rls_policy_tests.sql` cobre roteiro local de papéis, negações de RLS, slots, transição de publicação, incremento de versão, fallback público e auditoria de ausência de segredo. Requer Docker e Supabase local; nesta estação Docker não estava ativo, portanto não houve reset nem teste remoto.

## Pendências dos Blocos 3–8

- **Bloco 3:** Server Actions/validação de formulário, CRUD de catálogo, batch atomicamente limitado, archive/restore, duplicate draft e gravação do histórico.
- **Bloco 4:** upload, validação de arquivo, escrita em Storage, galeria/capa e regra de foto para publicar.
- **Bloco 5:** UI de contato padrão/override e política de edição correspondente.
- **Bloco 6:** UI segura de seleção dos dois slots e atualização de hero.
- **Bloco 7:** gestão de usuários/convites, com fluxo administrativo separado e revisão de `can_manage_users()`.
- **Bloco 8:** autosave, payloads com `version`, conflito de concorrência e UX de resolução.

## Riscos conhecidos

- Migrations ainda não foram executadas localmente porque o daemon Docker não está ativo.
- A geração de tipos ficou espelhada manualmente a partir das migrations pelo mesmo motivo; executar `npm run db:reset && npm run types:generate` quando o ambiente local estiver disponível e revisar o diff.
- A validação de publicação não exige foto até o upload seguro existir; o fluxo de publicação do Bloco 3 precisa preservar essa decisão/documentação.
