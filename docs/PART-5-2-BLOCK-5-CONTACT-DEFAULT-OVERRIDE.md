# Parte 5.2 — Bloco 5: Contato padrão / override

**Status:** Feito (validado em 2026-07-24 — ver §Q). Sem commit, sem push, sem migration remota.
**Checkpoint de partida:** `cffa2d1223289b8618f439aa00402db51cea0ace` (Bloco 4 fechado).
**Migration nova:** `20260724180000_home_highlight_media_independence.sql` (infra auditada) + `20260724190000_home_highlight_independent_banners.sql` (Modelo A) + `20260724191000_home_highlight_drop_listing_coupling.sql` (drop FK/colunas legadas). Schema Block 2 de contato permanece sem migration adicional de contato.

## A. Estado inicial e segurança

| Verificação | Resultado |
| --- | --- |
| Branch | `master` |
| HEAD no início | `cffa2d1 feat: enforce media requirements for listing publication` |
| Checkpoint existe | Sim (`git cat-file` + ancestor de HEAD) |
| `git status` inicial | árvore limpa |
| Commit / push neste bloco | **Não feitos** (parada antes do commit) |

Estado sujo legítimo no início: nenhum. Trabalho do Bloco 5 foi feito em cima do checkpoint limpo.

## B. Objetivo e domínio

Entregar contato WhatsApp da empresa (padrão) com override opcional por anúncio, com precedência:

1. override válido do anúncio  
2. padrão válido da empresa (`contact_settings`)  
3. ausência segura (sem `wa.me` quebrado)

Política de edição:

- editar o padrão afeta só anúncios que herdam;
- editar override não altera o padrão;
- remover override restaura herança (`NULL`);
- override vazio/inválido **não** substitui silenciosamente o padrão.

## C. Análise do schema (sem inventar campos)

Confirmado no Block 2 (sem nova migration):

| Objeto | Papel |
| --- | --- |
| `contact_settings` | Singleton público (`whatsapp_digits` 10–15); `SELECT` público; `UPDATE` só `can_manage_users()` (admin) |
| `listings.contact_override_whatsapp_digits` | Opcional; CHECK 10–15 ou `NULL` |
| `admin_activity_action.contact_settings_updated` | Auditoria de mudança do padrão |
| RPCs `save_*_listing_draft` | Já aceitam `p_contact_override_whatsapp_digits` |

Identidade de marca (nome, CRECI, Instagram) permanece em `src/data/contact.ts`. Digits estáticos ali continuam como fallback quando DB/env não resolvem.

**Rollback:** como não houve migration nova, rollback operacional = reverter o código do Bloco 5. Schema Block 2 permanece; não editar migrations antigas.

## D. Resolução efetiva e WhatsApp

| Módulo | Função |
| --- | --- |
| `lib/contact/whatsapp-digits.ts` | normalize / validate / format display / `resolveEffectiveWhatsAppDigits` |
| `lib/contact/company-contact.ts` | `getCompanyContact()` (React `cache`): DB → env → static |
| `lib/whatsapp.ts` | `buildWhatsAppUrl` retorna `string \| null`; mensagem com `encodeURIComponent` |
| `WhatsAppButton` | não renderiza se não houver href válido |

## E. Admin UI

| Superfície | Comportamento |
| --- | --- |
| `/admin/contato` | Formulário do WhatsApp da empresa; `requireAdmin`; nav “Contato” só para admin (`canManageContact`) |
| `updateContactSettingsAction` | Validação server-side + UPDATE RLS + `record_admin_activity` |
| Etapa Contato do listing form | Radios claros: “Usar WhatsApp da empresa” vs “específico deste anúncio”; preview “Número que aparece no site”; limpar custom → `NULL` |

Cópia leiga, alvos ≥44px, labels/`aria-*` nos controles principais.

## F. Catálogo público

- Selects de catálogo/detalhe/hero passam a incluir `contact_override_whatsapp_digits`.
- `CatalogListing` / `DetailListing` expõem `whatsappDigits` efetivo.
- Cards, lista, featured, detalhe e chrome (header/footer via `SiteShell`) usam a mesma precedência.
- JSON-LD do site usa telefone resolvido da empresa.

## G. Compatibilidade

Preservados: CRUD Block 3, gate/mídia Block 4, filtros/busca, URLs públicas, SEO básico, mobile chrome. Listagens antigas sem override herdam o padrão.

## H. Segurança

- Sem `service_role` no cliente.
- Mutations de padrão: `requireAdmin` + RLS `can_manage_users`.
- Override por anúncio: `requireCatalogManager` + RPCs existentes.
- Mutations de Destaques (anúncio/imagem): `requireAdmin` + RLS `can_manage_users` + bucket `home-highlights` separado de `listing-images`.
- Sem stack de auth nova.
- Metadata de auditoria não grava o número completo (apenas comprimentos).
- **Mídia pública (regressão L):** `dangerouslyAllowLocalIP` só é ligado quando o host do Supabase é loopback (`127.0.0.1` / `localhost` / `::1`). Em produção HTTPS (`*.supabase.co`) o flag permanece desligado (default SSRF-safe do Next 16).
- **Destaques (regressão M):** leitor público não assina paths de `listing_photos` para cards de destaque.

## I. Testes e validação

| Suíte | Comando | Resultado |
| --- | --- | --- |
| Contato + resolução | `npm run test:contact` | PASS |
| Admin foundation | `npm run test:admin` | PASS |
| Admin CRUD estrutural | `npm run test:admin-crud` | PASS |
| Detalhe público | `npm run test:detail` | PASS |
| Gate mídia Block 4 | `npm run test:listing-publication-media-gate` | PASS |
| DB contact isolation | `npm run test:db-contact` | PASS |
| DB CRUD Block 3 | `npm run test:db-crud` | PASS |
| Image validation Block 4 | `npm run test:image-validation` | PASS |
| Upload unit Block 4 | `npm run test:listing-photo-upload` | PASS |
| Gallery unit Block 4 | `npm run test:listing-photo-gallery` | PASS |
| Delete unit Block 4 | `npm run test:listing-photo-delete` | PASS |
| Reconcile Block 4 | `npm run test:listing-photo-reconcile` | PASS |
| **Public media flow (novo)** | `npm run test:listing-public-media-flow` | PASS (com `APP_URL=http://127.0.0.1:3006` → `/_next/image` 200) |
| **Home highlights independence (novo)** | `npm run test:home-highlights` | PASS (A–F + estrutural) |
| Lint | `npm run lint` | PASS (0 errors; warnings pré-existentes em smokes + transient unused import limpo) |
| Typecheck | `npm run typecheck` | PASS |
| Build | `npm run build` | PASS (`/admin/contato` + `/admin/destaques` listados; `dangerouslyAllowLocalIP: true` só no manifest local) |

## J. Auditoria visual (desktop)

Servidor de produção local após rebuild do fix de mídia (`next start -p 3006`):

- Home / catálogo: WhatsApp no header/footer preservado (Bloco 5).
- Detalhe **`teste-com-foto`** (`/fazendas-sitios/imovel-rural-4effdae558fb`): **foto de capa visível** após o fix (antes: ícone quebrado / 400 em `/_next/image`).
- Texto do anúncio (título, preço, WhatsApp) continua ok.
- **Destaques da Home:** após o fix de independência, a capa de `teste-com-foto` **não** deve mais aparecer como imagem do destaque (slot DEMO sem `highlight_storage_path` → placeholder da seção). Validação automatizada: `test:home-highlights`. Revalidação visual autenticada de Trocar imagem no browser — pendente (login).

**Bloqueios honestos:**

- Viewport mobile automatizado — não reauditado em largura estreita neste passo.
- Create/edit admin com upload no browser **exige login** — não refeito no MCP; coberto por `test:listing-public-media-flow` + `test:home-highlights`.
- Servidor antigo em `:3005` (build pré-fix) continua quebrado até rebuild/restart — validação visual do fix de next/image foi em `:3006`.
- Migration de destaques aplicada no Supabase **local** apenas.

## K. Riscos, pendências e pacote de revisão externa

### Riscos residuais

1. Fallback estático/env pode divergir do DB se alguém alterar só o código e não `contact_settings` (ou o contrário). Fonte canônica operacional passa a ser o DB.
2. `NEXT_PUBLIC_WHATSAPP_NUMBER` ainda entra na cadeia de fallback (não como override do DB quando o DB é válido e o app passa digits explícitos).
3. Admin visual do Bloco 5 não foi clicado no browser (auth).
4. `dangerouslyAllowLocalIP` é necessário só para Supabase local; se alguém apontar `NEXT_PUBLIC_SUPABASE_URL` para um host privado não-loopback em staging, o otimizador pode voltar a falhar — padrão documentado do Next 16.
5. Slots de Destaques sem upload próprio de `home-highlights` usam placeholder até o admin enviar imagem exclusiva (não há cópia automática de fotos de anúncio).
6. Migration `home_highlight_media_independence` ainda não foi aplicada em remoto (propositadamente).

### Pendências (fora deste bloco)

- Bloco 6 (hero admin UX completa), 7 (users), 8 (concorrência UX).
- Aprovação formal do Bloco 5 para marcar **Feito**.
- Rebuild/restart do processo em `:3005` se ainda estiver servindo o build antigo.
- Clique autenticado no browser em Trocar imagem / Remover imagem em `/admin/destaques`.

### Pacote para revisão externa

**Perguntas para o revisor**

1. A precedência `override válido → company DB → env/static → ausência` está correta para o produto?
2. Radios “empresa vs específico” são claros o bastante para operador leigo/idoso?
3. Ausência de migration nova é aceitável dado o schema Block 2?
4. Ocultar o CTA quando não há número (em vez de link morto) é o comportamento desejado?
5. Editor sem item de menu “Contato” + `AdminAccessDenied` na rota é a política certa?
6. Opt-in de `dangerouslyAllowLocalIP` só para loopback é aceitável para o ambiente local?

**Arquivos-chave a revisar**

- `site/src/lib/contact/whatsapp-digits.ts`
- `site/src/lib/contact/company-contact.ts`
- `site/src/lib/whatsapp.ts`
- `site/src/app/admin/contact-actions.ts`
- `site/src/app/admin/contato/page.tsx`
- `site/src/components/admin/contact-settings-form.tsx`
- `site/src/components/admin/listing-form.tsx` (etapa Contato)
- `site/src/lib/listings/{queries,mappers,detail-mappers,types,detail-types}.ts`
- `site/src/components/site/{site-shell,site-footer,site-header,site-json-ld}.tsx`
- `site/supabase/tests/block5_contact_tests.sql`
- `site/next.config.ts` + `site/src/lib/storage/supabase-image-remote-pattern.ts` (**fix mídia**)
- `site/src/components/listings/listing-gallery.tsx` (fallback `onError`)
- `site/scripts/assert-listing-public-media-flow.mjs`
- `docs/PROJECT-STAGES-OVERVIEW.md`

**Como validar localmente**

```bash
cd site
npm run test:contact
npm run test:admin
npm run test:admin-crud
npm run test:detail
npm run test:listing-publication-media-gate
npm run test:db-contact
npm run test:db-crud
npm run test:listing-public-media-flow
# opcional: APP_URL=http://127.0.0.1:3006 npm run test:listing-public-media-flow
npm run lint
npm run typecheck
npm run build
```

**Critérios de aceite sugeridos**

- [ ] Admin altera padrão; anúncios sem override refletem o novo número
- [ ] Anúncio com override não muda quando o padrão muda
- [ ] Remover override restaura o padrão
- [ ] Digitar override incompleto não grava string vazia no lugar do padrão
- [ ] Cards/detalhe/header/footer nunca geram `wa.me` sem dígitos
- [ ] Editor não altera `/admin/contato`
- [ ] Regressão Block 4 (gate mídia) continua verde
- [ ] Anúncio publicado com foto aparece no detalhe/card público (local: `/_next/image` 200)

## L. Regressão de mídia pública (investigação + fix)

**Status do bloco:** permanece **Implementada/validando** (não Feito).

### Sintoma (reproduzido)

Validação manual admin: texto do anúncio salvou e o listing público `teste-com-foto` apareceu, mas a foto selecionada **não** renderizava (ícone quebrado). DB/Storage estavam corretos:

| Camada | Evidência |
| --- | --- |
| `listing_photos` | 1 linha, `is_cover=true`, path `0912cf89-…/216faab0-….png` |
| `storage.objects` | objeto presente no bucket `listing-images` |
| Signed URL raw | HTTP 200 `image/png` |
| `/_next/image?url=…` | HTTP **400** `"url" parameter is not allowed` |
| Upload / gate publish | Intactos (listing publicado só com foto válida) |

### Causa raiz (não introduzida pelo Bloco 5)

**Latente Block 4 + env local + Next.js 16:**

1. `next.config.ts` hard-codava `protocol: "https"` e omitia `port` → não casava com `http://127.0.0.1:54321`.
2. Mesmo após corrigir `remotePatterns`, Next 16 bloqueia IPs privados/loopback no otimizador (`dangerouslyAllowLocalIP: false` por padrão SSRF).

`git diff cffa2d1 -- site/src` do Bloco 5 só altera contato (WhatsApp); **não** toca upload, Storage, `listing_photos` nem gate. A regressão foi descoberta na validação manual do Bloco 5, não causada pelos radios/FormData do contato.

### Fix mínimo

- Helper `supabase-image-remote-pattern.ts`: protocol/host/port derivados de `NEXT_PUBLIC_SUPABASE_URL`.
- `next.config.ts`: `remotePatterns` dinâmicos + `dangerouslyAllowLocalIP` **somente** para hosts loopback.
- `listing-gallery.tsx`: `onError` → placeholder (alinhado ao card cover), evita ícone quebrado se o otimizador falhar.

### Teste novo (gap E2E)

`npm run test:listing-public-media-flow` — create draft → upload → `listing_photos`+Storage → cover/reorder → publish gate → query anônima → signed URL → (opcional) `/_next/image` 200 → remove foto não-capa.

### Auditoria interna do diff de mídia

Escopo do fix vs checkpoint: `next.config.ts`, `supabase-image-remote-pattern.ts`, `listing-gallery.tsx`, script de fluxo + markers em `local-supabase-privileged.mjs` + script npm. Sem alteração de política de publicação Block 4.6. Sem commit/push.

## M. Regressão Destaques da Home × fotos de anúncio

**Status do bloco:** permanece **Implementada/validando** (não Feito).

### Sintoma (confirmado)

Anúncios criados no admin (ex.: `teste-com-foto`, `teste foto 2`) alteravam o conteúdo visual dos **Destaques da Home**. Tentativas anteriores trataram só isolamento de imagem/fallback; a regra de negócio correta é mais ampla.

### Especificação aprovada (grill-me)

Catálogo e Destaques são **sistemas 100% separados**:

- Destaques = **2 banners promocionais independentes** (não referenciam anúncios).
- Layouts: texto à esquerda / à direita / central.
- Campos próprios: chamada, título, complemento, preço (texto), imagem, botão opcional (URL ou WhatsApp da empresa), ativo.
- Completo = ativo + título + imagem; senão → placeholder da seção (rural/máquina por enquanto).
- Imagem: lado maior ≥640 px, lado menor ≥360 px, máx. 3 MB; horizontal 16:9 recomendado; bucket `home-highlights`.
- Animação: 2 faces de cubo (pendular), setas E/D, sem carrossel infinito — ref. `docs/videos.mp4`.
- Criar/editar/publicar/foto/capa/arquivar anúncio **nunca** altera destaques (e o inverso também).

### Fix (modelo A)

| Item | Detalhe |
| --- | --- |
| Spec (fonte de verdade) | `docs/PART-5-2-HOME-HIGHLIGHTS-INDEPENDENT-BANNERS-SPEC.md` |
| Migration infra | `20260724180000_…` **auditada e reescrita** — só bucket + colunas de path (sem validação acoplada a anúncio) |
| Migration modelo | `20260724190000_…` — campos de banner; snapshot **só** título/preço textual/URL pública; detach |
| Migration corretiva | `20260724191000_…` — **drop** `listing_id` / `image_id` / FKs; `company_whatsapp`; slots fixos |
| Leitor | `getHomeHeroSlides` lê só `home_hero_slots` (sem join listings / listing_photos / recent/featured) |
| Admin | `/admin/destaques` edita banner (layout, textos, CTA, imagem) — **sem** seletor de anúncio |
| Hero UI | `HeroListingCarousel` — `data-hero-mode="cube-faces"`; flip pendular (2 faces) |
| Teste | `npm run test:home-highlights` — fingerprint integral dos 2 slots + busca estrutural |

### Decisão de migration (proteção 2)

Como **não** houve migration remota nem commit das três arquivos locais:

1. **Não** reaproveitar a 180000 antiga sem auditoria — ela misturava validação ainda ligada a anúncios.
2. **Corrigir in-place** a 180000 (ainda não versionada) para infra-only.
3. Manter 190000 para Modelo A + snapshot permitido.
4. Adicionar **191000 corretiva** que remove colunas/FK legadas do modelo ativo (em vez de duas migrations locais contraditórias no estado final).
5. Remoto **não** migrado neste workstream.

### Riscos residuais

1. Slots sem imagem própria mostram placeholder até upload no admin.
2. Migration só no Supabase **local** — remoto não migrado.
3. Artes finais de placeholder ainda são rural/máquina (troca futura).
4. Validação manual completa (salvar B1/B2, rebuild, persistência) permanece na checklist de validação — ver §O.
5. Se Docker local estiver parado, `test:home-highlights` / `migration up` ficam bloqueados até o daemon subir.

## N. Estado Git (pós-implementação banners)

- HEAD permanece `cffa2d1` (sem commit deste trabalho).
- Alterações locais: Bloco 5 contato + mídia pública local + banners independentes + proteções.
- **Sem commit. Sem push. Sem deploy. Sem revisão externa. Sem marcar Feito.**

## O. Proteções adicionais (Modelo A) — verificação

**Status obrigatório:** `Implementada/validando`

| Verificação | Antes | Depois | Evidência |
|---|---|---|---|
| Banner possui listing_id ativo | Sim (FK + reader acoplado) | **Não** — coluna dropada | `20260724191000_…`; `database.ts` Row sem `listing_id`; teste D em `assert-home-highlights.mjs` |
| Home consulta listings | Sim (seleção/join) | **Não** | `home-hero.ts` select só `home_hero_slots`; busca estrutural no teste |
| Home consulta listing_photos | Sim (fallback de capa) | **Não** | `resolveHomeHighlightImage` + `home-highlight-image.ts`; assert `doesNotMatch listing_photos` |
| Novo anúncio altera banner | Sim (seleção recent/featured) | **Não** | fingerprint integral 2 slots antes/depois create/publish/edit/archive/delete |
| Foto de anúncio altera banner | Sim (capa → destaque) | **Não** | mesmos fingerprints após upload/capa; block4 delete cover não muda hero |
| Banner usa mídia própria | Parcial / fallback | **Sim** — bucket `home-highlights` | upload server-side ≥640×360 por lados / 3 MB; horizontal 16:9 recomendado; path `{slot}/{uuid}.ext` |
| Placeholder pertence ao módulo | Não (usava anúncio) | **Sim** — `/images/hero/*` | `HERO_PLACEHOLDER_IMAGES`; remove imagem → placeholder, não capa |

### Busca estrutural (proteção 12) — classificação final

| Ocorrência | Onde | Classificação | Ação |
|---|---|---|---|
| `listing_photos`, `cover`, `featured`, `recent` | `home-hero.ts`, `home-highlight-*.ts`, `hero-actions.ts` | Comentário de proibição | Mantido (asserção regex) |
| `scoreHeroRow` (`featured`) | `home-hero.ts` + re-export em `queries.ts` | Helper morto da era catálogo | **Removido** (+ asserção invertida em `assert-part4-chrome.mjs`) |
| `HomeHeroImageSource = "listing"` | `home-hero-types.ts` | Tipo morto | **Removido** |
| `listingOptions?: unknown` | `hero-selection-preview.tsx` | Prop morta | **Removida** |
| `listing_id` / `image_id` | `assert-home-highlights.mjs`, `local-supabase-privileged.mjs`, `block2_*.sql`, `block4_phase45_*.sql` | Acoplamento funcional em testes | **Eliminado** (fingerprint sem colunas legadas; teardown sem delete por `listing_id`) |
| `"whatsapp"` (rótulo interino) | `hero-actions.ts`, enum | Compat de leitura | Normalizado para `company_whatsapp` |

Pendência conhecida (fora do escopo desta proteção): `test:hero-media` é teste de browser da Parte 2.3D e exige `npx playwright install` + servidor — não executado.

### Checklist manual (ainda obrigatória — não validada só por placeholder)

- [ ] Salvar Banner 1 e Banner 2 no admin  
- [ ] Trocar somente a imagem do Banner 1  
- [ ] Criar anúncio com foto + editar capa → banners idênticos  
- [ ] Reiniciar servidor + rebuild → persistência  
- [ ] Confirmar ausência de cache/dados temporários indevidos  

## P. Campos textuais e CTA dos banners não renderizados

**Status do bloco:** permanece **Implementada/validando** (não Feito).

### Relato do teste manual

No admin de Destaques, alterar o **layout** e salvar fazia a Home mudar a posição do texto. Preencher e salvar **chamada, título, complemento, preço, botão e destino** não fazia esses valores aparecerem na Home.

### Reprodução (evidência)

Slot 1 no banco local (antes da correção) continha, por exemplo:

- `layout = center_content`
- `eyebrow / title / body / price_label / cta_*` preenchidos (`Sitio Leal`, etc.)
- `is_active = false`
- `highlight_storage_path = NULL`

HTML da Home (`http://127.0.0.1:3000/`):

- `data-hero-layout="center_content"` (layout do rascunho vazava)
- título renderizado = `Destaque` (placeholder)
- strings salvas (`Sitio Leal`, preço, URL) **ausentes** do HTML do hero

### Classificação

**Situação B** — os campos **estavam persistidos** no banco. A falha estava no **mapper/leitor público**, não no FormData/action.

### Causa raiz

Camada: `getHomeHeroSlides` → caminho de slot **incompleto**.

Regra aprovada: completo = `is_active` + título + imagem própria. Caso contrário → placeholder da seção.

O placeholder antigo:

1. **preservava** `layout` do rascunho (por isso o layout “funcionava” na Home);
2. **apagava** eyebrow, title, body, price e CTA (substituía por `title: "Destaque"`).

Isso criava a ilusão de fluxo parcial: layout chegava; textos “sumiam”. Na verdade os textos nunca saíam do banco — eram descartados só na montagem do slide público.

O admin (`asAdmin: true`) continuava mostrando os textos salvos, o que reforçava a percepção de “salvei, mas a Home não mostra”.

### Correção

| Item | Detalhe |
|---|---|
| Mapper puro | `home-hero-map.ts` — `mapHeroSlotRowToSlide` / `buildHeroPlaceholderSlide` |
| Placeholder público | **não** vaza layout nem textos do rascunho |
| Completo | preserva eyebrow, title, body, price, CTA URL / company_whatsapp |
| Admin UX | status + mensagem de sucesso explicam que a Home só exibe textos/botão quando ativo + título + imagem |
| Teste | `test:home-highlights` — continuidade de campos (incompleto vs completo) + caso H com dois slots completos |

### Campos (UI → FormData → DB → slide → Hero)

| Campo da UI | FormData | Banco | Slide | Hero |
|---|---|---|---|---|
| Chamada | `eyebrow` | `eyebrow` | `eyebrow` | sim |
| Título | `title` | `title` | `title` | sim |
| Complemento | `body` | `body` | `body` | sim |
| Preço | `priceLabel` | `price_label` | `price` | sim |
| Layout | `layout` | `layout` | `layout` | sim (`data-hero-layout`) |
| Ativo | `isActive` | `is_active` | `isActive` / `isComplete` | gate |
| Botão | `ctaEnabled` | `cta_enabled` | `ctaEnabled` | sim |
| Texto botão | `ctaLabel` | `cta_label` | `ctaLabel` | sim |
| Destino | `ctaKind` | `cta_kind` | `ctaKind` | via `href` |
| URL | `ctaUrl` | `cta_url` | `href` | `ButtonSweep` |
| WhatsApp empresa | `ctaKind=company_whatsapp` | tipo só | `href` resolvido | sem número no banner |

### Validação

- Automatizada: `npm run test:home-highlights` → 14 passed (inclui H).
- Manual autenticada (salvar B1/B2 no browser, hard refresh, rebuild): **pendente** — exige login admin; não declarar como validada.
- Nota: a suíte `test:home-highlights` chama `resetBannersSafe()` no `finally` e **limpa** o conteúdo dos slots após o teste.

### Riscos residuais

1. Textos só aparecem na Home quando o slot está **completo** (ativo + título + imagem válida: lado maior ≥640 px e lado menor ≥360 px).
2. Sem imagem, o admin salva o rascunho no banco, mas a Home continua em placeholder (agora sem vazar layout).
3. Reset da suíte de isolamento apaga conteúdo local dos slots.

---

## Q. Fechamento do bloco (validação autenticada)

**Status resultante:** **Feito**. A validação manual autenticada, que era o único bloqueio real (login admin), foi executada em 2026-07-24 no build de produção local.

### Ambiente da validação

| Item | Valor |
|---|---|
| Branch / HEAD | `master` / `cffa2d1` (checkpoint inalterado) |
| Supabase | local (`http://127.0.0.1:54321`), container `supabase_db_site` |
| Migrations | `…180000`, `…190000`, `…191000` aplicadas **só em local** |
| `home_hero_slots` | 16 colunas; **sem** `listing_id`, **sem** `image_id` (Modelo A confirmado por `information_schema`) |
| Bucket `home-highlights` | privado, `file_size_limit` = 3.145.728 (3 MB) |
| Servidores | `next start` em `:3010` (validação) e `:3011` (build novo, teste de persistência) |

### Suites

| Suíte | Comando | Resultado |
|---|---|---|
| Destaques independentes | `test:home-highlights` | PASS (14) |
| Contato | `test:contact` | PASS (assert de card ajustado ao passe visual — ver nota) |
| Contato DB | `test:db-contact` | PASS |
| Detalhe | `test:detail` | PASS |
| Admin / CRUD | `test:admin`, `test:admin-crud`, `test:db-crud` | PASS |
| Mídia Bloco 4 | `test:image-validation`, `test:listing-photo-upload`, `test:listing-photo-gallery`, `test:listing-photo-delete`, `test:listing-photo-reconcile`, `test:listing-publication-media-gate` | PASS |
| Fluxo público de mídia | `APP_URL=http://127.0.0.1:3010 test:listing-public-media-flow` | PASS (8) — `/_next/image` 200 |
| Passe visual | `test:catalog-view`, `test:catalog-nav`, `test:part4`, `test:featured`, `test:hero` | PASS |
| Qualidade | `lint`, `typecheck`, `build` | PASS (0 erros; 9 warnings pré-existentes em smokes) |
| Browser Parte 2.3D | `test:hero-media` | **não executado** (exige Playwright + servidor) |

**Nota sobre `test:contact`:** o passe visual removeu os botões dos cards da grade. O assert que exigia `whatsappDigits={listing.whatsappDigits}` em `listing-card.tsx` foi substituído por uma asserção de que o card **não** constrói CTA de WhatsApp. O contrato de contato (nunca gerar `wa.me` sem dígitos) continua verificado no detalhe, header e footer.

### Contato — critérios de aceite

Padrão original `5500000000000` alterado durante o teste e **restaurado** ao final.

| Cenário | href observado | Resultado |
|---|---|---|
| Padrão propaga para anúncio sem override | `wa.me/5586999990001` | PASSOU |
| Override sobrepõe o padrão | `wa.me/5586999990002` | PASSOU |
| Mudar o padrão não altera anúncio com override | anúncio `…0002`, header `…0003` | PASSOU |
| Remover override restaura o padrão | `wa.me/5586999990003` | PASSOU |
| Override incompleto (`55869`) não apaga padrão nem gera link morto | validação bloqueou; anúncio voltou ao padrão | PASSOU |

Mensagem de validação do override incompleto: *"Número incompleto. Continue digitando ou escolha o WhatsApp da empresa."*

### Destaques — critérios de aceite

Banner 1 (`left_content`) e Banner 2 (`center_content`) preenchidos pelo formulário real e salvos.

| Cenário | Resultado |
|---|---|
| Todos os campos do Banner 1 na Home (chamada, título, complemento, preço, botão) | PASSOU |
| Todos os campos do Banner 2 na Home, com valores distintos | PASSOU |
| Botão destino URL livre | PASSOU — `href` = `/fazendas-sitios`, depois `/maquinas` |
| Botão destino WhatsApp da empresa | PASSOU — `href` = `wa.me/5500000000000`, sem número gravado no banner |
| `data-hero-layout` reflete o layout escolhido | PASSOU (`left_content` → `center_content`) |
| Alterar só o título / só o preço / só o layout | PASSOU — nenhum outro campo mudou |
| Desligar o botão | PASSOU — botão sai da Home, textos ficam |
| Slot inativo → placeholder | PASSOU — textos do rascunho **ausentes** do HTML |
| Slot sem imagem própria → placeholder | PASSOU — textos do rascunho **ausentes** do HTML |
| Reativar slot | PASSOU — conteúdo volta |
| Remover imagem (clique real no admin) | PASSOU — *"Imagem removida. A Home usará o placeholder da seção."* |
| Persistência após rebuild + processo novo (`:3011`) | PASSOU — todos os campos dos 2 slots no HTML |

**Vazamento de rascunho: não houve.** Com slot inativo ou sem imagem, a Home não expôs título, chamada, complemento, preço, botão nem o layout do rascunho — a correção de §P se sustenta em uso real.

### Isolamento catálogo × banners (manual)

Fingerprint integral dos dois slots antes e depois de mutações reais feitas pelo admin (editar título e preço de anúncio publicado; criar rascunho novo):

```
1|B1 TITULO EDITADO|B1 CHAMADA 111|B1 COMPLEMENTO 111|R$ 999.999|center_content|true|1/829da8af-….jpg|false||||2026-07-25 01:59:57.941777+00
2|B2 TITULO 222|B2 CHAMADA 222|B2 COMPLEMENTO 222|R$ 222.222|center_content|true|2/bafe5a24-….jpg|true|url|/maquinas|B2 BOTAO 222|2026-07-25 01:56:27.646672+00
```

Idêntico byte a byte antes e depois, **inclusive `updated_at`**. Troca de capa não pôde ser feita manualmente (o anúncio disponível tinha uma única foto) — coberta pelo caso B automatizado de `test:home-highlights`.

### Limitação de método

O upload de imagem por clique no browser não é validável por automação: o botão abre o seletor de arquivos do sistema, inacessível às ferramentas. O passo de imagem foi executado por `scripts/upload-banner-image-manual.mjs`, que chama **a mesma** `uploadHomeHighlightImage` usada pela server action, com JPEGs reais (`docs/videos/_frames/*.jpg`). Validado assim: aceitação do arquivo, gravação em `home-highlights`, path `{slot}/{uuid}.ext`, e efeito na Home. **Remover imagem** foi validado por clique real.

### Riscos residuais após o fechamento

1. Migrations dos banners seguem **apenas locais** — aplicação remota é etapa própria, fora deste bloco.
2. `dangerouslyAllowLocalIP` continua restrito a hosts loopback; apontar Supabase para host privado não-loopback em staging pode quebrar o otimizador de imagem.
3. Fallback estático/env de contato pode divergir do DB se alterado só no código; fonte canônica operacional é o DB.
4. `test:home-highlights` chama `resetBannersSafe()` e **apaga o conteúdo dos slots** — rodar a suíte após configurar banners reais exige reconfigurar.
5. Upload de imagem do destaque por clique no browser permanece sem cobertura automatizada (limitação de ferramenta, não do produto).

### Pendências de higiene local (não bloqueiam o bloco)

- Os slots contêm os textos de validação (`B1 …` / `B2 …`) e precisam ser preenchidos com conteúdo real antes de qualquer publicação.
- Marcadores `ISOLAMENTO 777` no catálogo local (sufixo em um anúncio publicado e um rascunho) não foram removidos.

---

**Encerramento:** Bloco 5 **Feito** com base na validação de §Q. Sem commit, sem push, sem migration remota, sem revisão externa.
