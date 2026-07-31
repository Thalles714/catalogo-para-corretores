# Senior Playbook — Piaui (vivo)

**Criado:** 2026-07-26  
**Fonte de verdade cruzada:** `PROJECT-STAGES-OVERVIEW.md`, `PROJECT-PLAN.md`, docs `PART-*`, código em `site/`.  
**Modo:** híbrido (playbook + coaching). Execução de feature **só após ok explícito** do usuário. Commits só se pedido.

> **Estado confirmado (2026-07-26):** Partes 0–3, redesign 4, admin 5.1 e **5.2 Blocos 1–8 Feito**. Passe visual recente **fora das etapas** (já feito) — “Feito” ≠ congelado. **Próximo:** oficial Parte 5 (LPs + eventos). Depois: oficiais 6 → 7.

---

## Como usar este documento

1. Trabalhe **um passo por vez**; não reabra etapas fechadas salvo regressão ou pedido explícito.
2. Fale com o usuário em **visão geral + recomendação**; detalhe técnico fica no plano interno / prompts deste playbook.
3. Em trade-off com impacto visível: **2 opções em 2 frases + recomendação** — sem “React vs X”.
4. Ao fechar um passo: micro-aula (3–5 bullets), salvo se o usuário pedir **modo entrega**.
5. Atualize a tabela “Progresso” abaixo quando um item mudar de status.

### Progresso rápido

| Passo | Status |
|-------|--------|
| 5.2 · B6.1 Reordenar 1ª face | **Feito** (2026-07-26) — Home abre no slot 1; UI “Trocar os dois” |
| 5.2 · B6.2 Auditoria `admin_activity` | **Feito** (2026-07-26) — helper + histórico na UI + teste J |
| 5.2 · B6.3 `highlight_alt_text` editável | **Feito** (2026-07-26) |
| 5.2 · B6.4 Janela de vigência | **Feito** (2026-07-26) — `starts_at`/`ends_at`; teste L |
| 5.2 · B6.5 Upload pela UI (automação) | **Feito** (2026-07-26) — `FromFormData` + `test:home-highlight-upload-ui` + teste M |
| 5.2 · Bloco 7 Usuários / convites | **Feito** (2026-07-26) — `/admin/usuarios` + `admin_set_profile_role` + `test:db-users` |
| 5.2 · Bloco 8 Concorrência / UX conflito | **Feito** (2026-07-26) — version unificada mídia+CRUD; aviso + recarregar |
| Oficial Parte 5 — LPs + eventos | Pendente |
| Oficial Parte 6 — SEO / GTM / perf | Pendente |
| Oficial Parte 7 — QA / deploy / manual | Pendente |

---

## Faixa paralela — polish / alteração pontual

Se o usuário pedir mudança **fora** do passo atual do playbook (UI, copy, ajuste pontual):

1. **Pare** o passo do playbook (não misture no mesmo commit mental).
2. Gere um **mini-prompt isolado** com:
   - Objetivo (1 frase)
   - Dentro / fora (o que muda e o que **não** mexe)
   - Arquivos prováveis (após olhar o repo)
   - Aceite (browser e/ou `npm run test:…`)
   - Risco de regressão
   - Pergunta: “Posso executar este mini-escopo?”
3. Só execute após confirmação.
4. **Escale para o playbook** (não trate como mini) se tocar: schema, Storage, RLS, publish gate, contato/destaques “de verdade”, auth/papéis.
5. Se alterar comportamento duradouro: anote aqui **e** em `PROJECT-STAGES-OVERVIEW.md` (passe fora das etapas ou nota no bloco).

**Passe visual já registrado (2026-07-24):** cards 4/3 + meta fora; CRECI só detalhe/rodapé; topbars limpas; seções dedicadas de destaque da Home removidas (cobertas pelos 2 banners). Ver overview.

---

## Não replanejar (Bloco 5 já entregou)

Fonte: overview § “Bloco 6 reescopado” + `PART-5-2-HOME-HIGHLIGHTS-INDEPENDENT-BANNERS-SPEC.md` + validação §Q do Bloco 5.

- 2 slots fixos e persistentes em `/admin/destaques`
- Campos próprios (chamada, título, complemento, preço textual) + 3 layouts
- Imagem exclusiva no bucket `home-highlights` (validação server-side)
- CTA opcional: URL livre ou WhatsApp da empresa (resolvido na leitura)
- Gate de slot completo (ativo + título + imagem) + placeholder sem vazar rascunho
- Isolamento total do catálogo (`test:home-highlights`)

Bloco 6 **não** redesenha o modelo de banners nem reabre o acoplamento com anúncios.

---

# Parte 5.2 — Bloco 6 (ordem fixa)

**Objetivo do bloco:** ops dos Destaques — ordem da 1ª face, auditoria, alt text, agenda, cobertura de upload pela UI.  
**Doc âncora:** overview § Bloco 6; spec de banners; código `hero-actions.ts`, `home-hero*.ts`, `/admin/destaques`.

### Testes-base do domínio (rodar após cada item que tocar destaques)

```bash
cd site
npm run test:home-highlights
npm run test:hero
npm run test:contact   # se o passo tocar CTA WhatsApp / resolução de contato
npm run typecheck
```

---

## B6.1 — Reordenar qual banner é a 1ª face

**Decisão de produto (2026-07-26):** a Home **continua abrindo pelo slot 1**. O admin “escolhe o primeiro” **colocando o que deve aparecer primeiro no slot 1**. Não há (e não deve haver) campo de ordem de face separado — slot 1 = 1ª face do cubo, por contrato.

| | |
|---|---|
| **Objetivo** | Deixar essa regra óbvia e fácil de operar em `/admin/destaques`, sem mudar a ordem fixa slot 1 → slot 2 na Home. |
| **Aceite** | UI deixa claro que **Destaque 1 = primeira face**; se houver ajuda de troca, ela só **move conteúdo** entre slot 1 e 2 (a Home segue abrindo no 1); gate de slot completo, placeholders e isolamento do catálogo intactos; `test:home-highlights` + checagem visual. |
| **Riscos** | (1) Placeholder ainda é *slot-bound* (slot 1 ≈ rural, slot 2 ≈ máquina) — ao trocar conteúdo entre slots, a arte de fallback pode não combinar com o tema do banner. (2) Troca mal feita (só textos, esquecer imagem/CTA) deixa slots inconsistentes. (3) Spec do Bloco 5 dizia “não reordenar”; aqui **não** mudamos ordem de exibição — só operação/conteúdo no slot 1. |
| **Prompt ideal de execução** | Não inventar `display_order`. Confirmar reader `.order("slot")` / face 1 = slot 1. Entregar o escopo escolhido abaixo (labels e/ou action de swap atômico de todos os campos do banner, incl. path de imagem). Activity log se swap. Testes + browser. Fora: schema de listings, contato, vigência, alt text (itens seguintes). |
| **Testes sugeridos** | `npm run test:home-highlights`, `npm run test:hero`, browser Home + `/admin/destaques`, `npm run typecheck` |

**Trade-off (o que entregar neste item):**  
**A)** Só **rótulos/copy** (“Destaque 1 — abre primeiro na Home”) — zero risco, zero schema.  
**B)** Rótulos **+ botão “Trocar os dois” / “Tornar este o primeiro”** que troca o conteúdo completo entre slot 1 e 2 de uma vez — o cubo continua abrindo no 1, mas o admin não precisa recopiar campos na mão.  
**Recomendação:** **B** se o cliente troca a campanha da frente com frequência; **A** se quase nunca. Padrão sugerido neste projeto: **B** (pouco código, valor operacional claro).

**Status:** **Feito** (2026-07-26) — opção B entregue: rótulos + `swapHeroBannerSlotsAction` / `swapHomeHighlightBanners`; testes I/I2 em `test:home-highlights`.

---

## B6.2 — Auditoria em `admin_activity`

| | |
|---|---|
| **Objetivo** | Toda alteração relevante de destaque deixa rastrou confiável no histórico admin (quem / o quê / quando), no mesmo espírito do contato (`contact_settings_updated`). |
| **Aceite** | Operações de banner (salvar, upload, remover imagem, **e** as novas: reordenar, alt text, vigência) geram evento; metadata mínima sem PII/segredo; leitura/consulta alinhada ao padrão Block 2; teste ou assert que prove o registro. |
| **Riscos** | Overview dizia “banners ainda não têm ação equivalente” — **no código atual** `hero-actions.ts` já chama `record_admin_activity` com `hero_slot_updated` em save / upload / remove. O trabalho é **auditar lacunas e fechar** (reordenação, alt text, agenda, eventual UI de histórico), não reinventar do zero. Evitar metadata gigante ou diffs completos (Block 2: append-only, eventos pequenos). |
| **Prompt ideal de execução** | Inventariar todas as mutações de `home_hero_slots` e actions; mapear o que já grava `hero_slot_updated`; completar ops faltantes; se houver tela de atividade, exibir de forma leiga; cobrir com assert (lib ou DB) sem exigir UI de seletor de arquivo. |
| **Testes sugeridos** | Extensão de `test:home-highlights` ou script assert de activity; `npm run test:db-contact` só se compartilhar helpers; `typecheck` |

**Status:** **Feito** (2026-07-26) — `recordHeroSlotActivity` em todas as actions atuais; ops reservadas `update_alt_text` / `update_schedule` para B6.3/B6.4; lista “Histórico recente” em `/admin/destaques`; teste J em `test:home-highlights`.

---

## B6.3 — `highlight_alt_text` editável no admin

| | |
|---|---|
| **Objetivo** | Admin edita o texto alternativo da imagem do destaque na tela (acessibilidade + SEO de imagem), sem depender só do valor gravado no upload. |
| **Aceite** | Campo visível em `/admin/destaques` por slot; salva e reidrata; Home/prévia usam o valor; upload continua podendo sugerir/preencher default; vazio tratado com fallback seguro já existente; não altera path Storage. |
| **Riscos** | Sobrescrever alt no upload sem querer; validação de tamanho/conteúdo inconsistente com o contract de upload; esquecer revalidate de paths da Home. |
| **Prompt ideal de execução** | Campo já existe no schema (`highlight_alt_text`) e é escrito em `uploadHomeHighlightImage`; expor no form de slot + `saveHeroSlotAction` (ou action dedicada); validar server-side; atualizar `test:home-highlights` / UI assert; sem migration se coluna já basta. |
| **Testes sugeridos** | `npm run test:home-highlights`, browser admin, `typecheck` |

**Status:** **Feito** (2026-07-26) — campo “Texto alternativo da imagem” em `/admin/destaques`; `saveHeroBannerAction` persiste `highlight_alt_text` + activity `update_alt_text` quando muda; upload sem `altText` preserva alt existente; teste K.

---

## B6.4 — Janela de vigência (agendar início/fim)

| | |
|---|---|
| **Objetivo** | Admin agenda quando um destaque entra e sai do ar, além do interruptor ativo/inativo manual. |
| **Aceite** | Campos início/fim (timezone explícito, preferência America/Sao_Paulo ou UTC documentado); Home só mostra slot completo **e** dentro da janela; fora da janela → mesmo comportamento de incompleto/placeholder (sem vazar rascunho); admin deixa claro “agendado / no ar / expirado”; testes cobrem bordas (antes, durante, depois, só início, só fim). |
| **Riscos** | Clock skew / timezone; conflitar com `is_active` (definir precedência: ex. precisa estar ativo **e** dentro da janela); cache/`revalidatePath` não “acordar” sozinho no instante do horário — documentar limite (TTL/revalidate) ou estratégia simples; migration + RLS checks. |
| **Prompt ideal de execução** | Migration aditiva em `home_hero_slots` (`starts_at` / `ends_at` nullable); regras no reader `getHomeHeroSlides` / map; UI datetime no admin; activity log; testes de borda; **não** acoplar a listings. |
| **Testes sugeridos** | `npm run test:home-highlights` (casos de janela), eventual `test:db-*` novo se houver checks SQL, `typecheck`, browser |

**Trade-off:**  
**A)** Só datas no admin + filtro na leitura (simples; Home pode atrasar até próximo revalidate).  
**B)** A + job/cron de revalidate (mais “na hora”; mais infra).  
**Recomendação:** **A** agora; documentar o atraso aceitável até a Oficial 7 / ops.

**Status:** **Feito** (2026-07-26) — `starts_at`/`ends_at` (timestamptz UTC); admin edita em America/Sao_Paulo; Home on-air = ativo + completo + janela; labels Agendado/No ar/Expirado; activity `update_schedule`; teste L; atraso de cache documentado (trade-off A).

---

## B6.5 — Cobertura automatizada do upload pela UI

| | |
|---|---|
| **Objetivo** | Provar por automação o caminho admin → action → Storage → Home, fechando a lacuna do seletor nativo de arquivo (validação manual do Bloco 5 usou `upload-banner-image-manual.mjs`). |
| **Aceite** | Teste automatizado que exercita a **mesma** server action / pipeline da UI (não só a lib isolada); cobre sucesso + 1–2 rejeições (MIME/tamanho); limpa fixtures sem deixar lixo permanente; documentado no script/`package.json`. |
| **Riscos** | Flaky se depender de browser file picker; poluir slots reais (`test:home-highlights` já reseta banners — coordenar); duplicar cobertura sem valor. |
| **Prompt ideal de execução** | Preferir integração chamando `uploadHeroSlotImageAction` / FormData com JPEG de `docs/videos/_frames/` (espelhando o manual script), registrado como `npm run test:…`; opcional Playwright só se o time quiser E2E real — não bloquear o bloco nisso. |
| **Testes sugeridos** | Novo script + `npm run test:home-highlights` regressão; `test:image-validation` se compartilhar contratos |

**Trade-off:**  
**A)** Integração via action/FormData (rápido, estável).  
**B)** E2E browser com input file (prova UI real; mais frágil/lento).  
**Recomendação:** **A** como aceite do Bloco 6; **B** opcional depois.

**Status:** **Feito** (2026-07-26) — `uploadHomeHighlightImageFromFormData` (mesmo contrato FormData da UI/`uploadHeroSlotImageAction`); script `npm run test:home-highlight-upload-ui` (sucesso com JPEG real + rejeições MIME/tamanho/vazio; restaura banners); teste **M** em `test:home-highlights`; alt omitido no FormData preserva alt admin.

---

## Critério de fechamento do Bloco 6

- Itens B6.1–B6.5 feitos com aceite acima. ✅
- Overview atualizado (Bloco 6 → Feito; próximo Bloco 7). ✅
- Micro-aula ao usuário (salvo modo entrega).
- Commit **somente** se pedido.

**Bloco 6 fechado** (2026-07-26).

---

# Parte 5.2 — Bloco 7 — Usuários / convites

| | |
|---|---|
| **Objetivo** | Admin gerencia quem acessa o painel (convite / papel), usando `can_manage_users()` e o modelo de roles do Block 2 (`user \| editor \| admin`). |
| **Aceite** | Fluxo leigo documentado; promover/revogar sem SQL manual no dia a dia; editor ≠ admin nas permissões já definidas; sem expor service role no client; testes de gate (app + RLS conforme escopo). |
| **Riscos** | Lockout do último admin; confusão editor vs admin (hero/contato só admin); scripts `admin:create` / `admin:promote` já existem — integrar sem duplicar fontes de verdade. |
| **Prompt ideal de execução** | Ler Block 2 + `SECURITY-PLAN` + scripts `site/scripts/create-admin.mjs`; desenhar UI mínima de usuários; RPC/actions só com `can_manage_users()`; nunca hard-delete de auth sem plano; asserts `test:app-auth-gate` / admin. |
| **Testes sugeridos** | `npm run test:admin`, `npm run test:app-auth-gate`, `npm run test:app-gate`, `typecheck`; DB/RLS se houver migration |

**Status:** **Feito** (2026-07-26) — `/admin/usuarios` (admin only); `admin_set_profile_role` com bloqueio do último admin; criar acesso via Auth Admin (service role só no servidor) + RPC de papel; Destaques/Contato/Usuários ocultos de editor; `test:db-users` + `test:admin`; scripts `admin:*` permanecem como escape hatch.

---

# Parte 5.2 — Bloco 8 — Concorrência / UX de conflito

| | |
|---|---|
| **Objetivo** | Fechar o contrato de `version` + UX quando dois operadores (ou abas) salvam o mesmo anúncio; consolidar o que o Bloco 3 já iniciou (autosave parcial). |
| **Aceite** | Conflito detectado de forma previsível; mensagem leiga; caminho de resolução (recarregar / sobrescrever conforme decisão de produto); mídia e CRUD alinhados ao mesmo `version` onde o plano 4.0 pediu; testes de concorrência existentes continuam verdes. |
| **Riscos** | Fronteira fina com autosave atual — não redesenhar CRUD; race em foto vs metadados; over-engineering (OT vs “ganhou quem salvou por último com aviso”). |
| **Prompt ideal de execução** | Auditar uso atual de `version` em listing actions + upload; unificar regra; UI de conflito; cobrir com testes de concorrência já no `package.json` (`test:listing-photo-*-concurrency`, publication concurrency). |
| **Testes sugeridos** | `npm run test:admin-crud`, concurrency scripts de mídia/publish, `typecheck` |

**Trade-off:**  
**A)** Aviso + recarregar (simples, seguro para leigo).  
**B)** Merge campo a campo (complexo, erro humano).  
**Recomendação:** **A**.

**Status:** **Feito** (2026-07-26) — mensagem única `LISTING_VERSION_CONFLICT_*`; actions de mídia exigem `expectedVersion` e fazem bump de `listings.version`; formulário/listas com CTA “Recarregar”; remount via `key={id-vversion}`; testes `test:admin-crud` + gallery/delete asserts.

**Bloco 8 fechado** (2026-07-26). Parte 5.2 (Blocos 1–8) completa no playbook.

---

# Oficial Parte 5 — LPs + camada de eventos

*(Ainda sem nome “Parte X” na numeração do usuário — ver legenda do overview.)*

| | |
|---|---|
| **Objetivo** | Landing pages para Ads/Instagram + eventos de funil, **sem** prova social inventada. |
| **Aceite** | LPs indexáveis ou noindex conforme decisão de Ads; CTA WhatsApp com contexto; dataLayer/eventos padronizados (ARCHITECTURE §8 fase 5); conteúdo real/aprovado; build + smoke. |
| **Riscos** | Inventar depoimentos/números; misturar tracking antes do GTM único (Parte 6); desviar do design system. |
| **Prompt ideal de execução** | Partir de `ARCHITECTURE.md` + `PROJECT-PLAN` §6; inventariar rotas LP necessárias com o usuário (produto); implementar páginas + eventos mínimos; skills frontend/viral só se for superfície de conversão nova; sem GTM container ainda se a Parte 6 for o dono do snippet. |
| **Testes sugeridos** | `npm run test:contact` / WhatsApp asserts se LPs usarem CTA; `test:nav` se entrar no chrome; `build`, `typecheck`; asserts novos de LP se criados |

---

# Oficial Parte 6 — SEO técnico, GTM, performance

| | |
|---|---|
| **Objetivo** | Sitemap, GTM único (`NEXT_PUBLIC_GTM_ID`), performance auditável; GA4/Ads/Meta **só** via GTM. |
| **Aceite** | `sitemap` / robots conforme ARCHITECTURE; um container GTM; auditoria real (Lighthouse ou equivalente) com achados tratados ou documentados; sem PII em URLs analytics (`SECURITY-PLAN`). |
| **Riscos** | Dois snippets de pixel; SEO quebrando noindex de draft; Core Web Vitals em imagens hero/catálogo. |
| **Prompt ideal de execução** | Implementar/ligar `sitemap.ts`; env GTM; revisar metadata das rotas públicas; checklist perf (imagens, cache); documentar eventos já emitidos na Parte 5. |
| **Testes sugeridos** | `build`, asserts SEO se existirem; smoke manual de GTM em preview; `test:detail` / catálogo para regressão de metadata |

---

# Oficial Parte 7 — Segurança, QA, deploy, manual

| | |
|---|---|
| **Objetivo** | Hardening, matriz de aceite, deploy Vercel, manual do cliente leigo. |
| **Aceite** | Checklist de segurança (`SECURITY-PLAN` itens Parte 7); QA das jornadas críticas (público + admin); produção no ar sem seeds fictícios; manual curto em português para o cliente. |
| **Riscos** | Deploy com `.env` errado; service role vazada; esquecer RLS em feature tardia; manual desatualizado vs UI real. |
| **Prompt ideal de execução** | Matriz de aceite a partir deste playbook + overview; `test:remote-matrix` / gates; CSP/headers conforme plano; deploy + smoke produção; escrever manual com screenshots das telas reais. |
| **Testes sugeridos** | Suíte ampla: `test:admin*`, `test:home-highlights`, `test:listing-*` críticos, `test:remote-matrix`, `test:app-gate`, `build`, `lint`, `typecheck` |

---

## Mapa rápido de scripts (`site/package.json`)

| Área | Scripts úteis |
|------|----------------|
| Destaques / hero | `test:home-highlights`, `test:home-highlight-upload-ui`, `test:hero`, `test:hero-media` |
| Usuários / papéis | `test:admin`, `test:db-users`, `test:app-auth-gate`, `test:app-gate` |
| Contato / WhatsApp | `test:contact`, `test:db-contact` |
| Admin / CRUD | `test:admin`, `test:admin-crud` |
| Mídia anúncio | `test:listing-photo-*`, `test:image-validation`, `test:db-listing-*` |
| Publish gate | `test:listing-publication-media-gate*` |
| Auth gates | `test:app-gate`, `test:app-auth-gate` |
| Catálogo público | `test:filters`, `test:catalog-nav`, `test:catalog-view`, `test:detail`, `test:part4` |
| Qualidade | `lint`, `typecheck`, `build` |
| Remoto | `test:remote-matrix` |

---

## Coaching — fila atual

1. **Prep fechamento (feito 2026-07-26):** QA crítica · matriz de aceite rascunho · manual operador rascunho · `sitemap`/`robots` + esqueleto `dataLayer` · checklist segurança prep.  
   Docs: `ACCEPTANCE-MATRIX-DRAFT.md`, `OPERATOR-MANUAL-DRAFT.md`, `SECURITY-PREP-CHECKLIST.md`, `DEMO-COMERCIAL-CHECKLIST.md`.  
2. **Agora:** demo comercial com o cliente (`DEMO-COMERCIAL-CHECKLIST.md`). **Adiar** oficiais 5–6 até orçamento + conteúdo real + tráfego.  
3. **Depois do fechamento:** oficial Parte 5 (LPs + emitir mais eventos) → 6 (GTM único sobre o dataLayer) → 7 (CSP/headers, deploy, matriz/manual finais).  
4. Residual de mídia em `docs/videos*` / exemplos de foto — só se alimentar a demo.

---

## Histórico de passes paralelos

| Data | O quê | Onde documentar |
|------|-------|-----------------|
| 2026-07-24 | Refinagem visual (cards, topbars, remoção seções destaque Home) | Overview (já registrado) |
| 2026-07-26 | Mini: miniaturas admin em qualquer status; mídia editável em arquivado; 5 exemplos publicados | Overview + migration `20260726180000_allow_archived_listing_media_ops.sql` |
