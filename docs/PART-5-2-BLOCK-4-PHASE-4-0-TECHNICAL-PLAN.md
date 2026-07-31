# 1. Estado inicial

**Escopo deste documento:** planejamento técnico da Parte 5.2, Bloco 4, Fase 4.0. Não há alteração de UI, implementação de upload, migration, instalação de biblioteca, mudança de `.env.local`, commit, push ou operação remota neste trabalho.

## Evidência de repositório

| Verificação | Resultado |
| --- | --- |
| Branch | `master` |
| HEAD | `a0c898b feat: add secure catalog management workflows` |
| `git status` | árvore limpa antes deste relatório |
| `git diff --stat` | sem diff antes deste relatório |
| `git diff --check` | sem problemas antes deste relatório |
| `.env.local` | não é rastreado pelo Git |

O Bloco 3 permanece intacto. Em especial, seus formulários, RPCs `save_machine_listing_draft`/`save_rural_listing_draft`, transições de ciclo de vida, autosave e duplicação não serão reimplementados pelo Bloco 4.

# 2. Estado atual de mídia

## Dados, relações e ordenação

- `public.listing_photos` já existe desde `20260718120200_catalog_tables.sql`. Seus campos são `id`, `listing_id`, `storage_path`, `position`, `is_cover`, `alt_text` e `created_at`.
- A relação é N:1 com `public.listings`; a FK `listing_id` usa `ON DELETE CASCADE`. Portanto, um hard-delete de listing apagaria metadados de foto no banco, mas **não há garantia de apagar os objetos do Storage**. Como o fluxo operacional atual é archive, e não hard-delete, isso não deve ser ativado no Bloco 4 sem compensação explícita.
- Regras atuais: `UNIQUE(listing_id, position)`, `CHECK(position >= 0)`, `UNIQUE(storage_path)` e índice parcial único `listing_photos_one_cover_per_listing` para no máximo uma capa por anúncio. Há índice `(listing_id, position)`.
- A capa funcional é `is_cover = true`; quando não há capa marcada, a aplicação usa a menor `position`. Evidência: `site/src/lib/listings/mappers.ts` (`pickCoverPhoto`) e `site/src/lib/listings/detail-mappers.ts` (ordem capa, depois posição).
- O schema não obriga hoje que exista uma capa, que exista foto, que posições sejam contíguas, nem que `storage_path` tenha o prefixo do `listing_id`. Essas invariantes são necessárias para upload/reordenação segura.
- `home_hero_slots.image_id` referencia `listing_photos.id` com `ON DELETE SET NULL`. Apagar uma foto escolhida para hero não impede o delete; o slot continua apontando para o listing e passa a usar capa/próxima foto no leitor de hero. Evidência: `20260721140100_hero_contact_and_activity.sql` e `site/src/lib/listings/home-hero.ts`.

## Storage e URLs

- Bucket: `listing-images`, privado (`public = false`), limite de 5 MiB e MIME declarado permitido `image/jpeg`, `image/png`, `image/webp`. Evidência: `site/supabase/migrations/20260718120400_storage.sql`.
- Convenção documentada: `{listing_id}/{uuid}.{ext}`. A policy de leitura usa o primeiro segmento via `storage.foldername(name)[1]`, convertido para UUID. Logo, nomes fora dessa forma podem quebrar RLS ou causar erro de cast.
- A policy de leitura `listing_images_select_published_or_admin` permite objeto apenas a admin ou quando a pasta corresponde a um listing publicado. Após o Bloco 2, as policies de `INSERT`, `UPDATE` e `DELETE` de `storage.objects` foram removidas deliberadamente; hoje não há escrita de Storage pelo cliente autenticado.
- Os metadados de `listing_photos` permitem `SELECT` para anúncio publicado ou `can_manage_catalog()` e `INSERT`/`UPDATE` apenas para `can_manage_catalog()`. Não há policy `DELETE` de metadados no estado atual.
- `createListingImageSignedUrl()` busca primeiro o metadado em `listing_photos`, confere o status do anúncio e chama `createSignedUrl` no bucket privado. TTL padrão: 120 s. Não usa `getPublicUrl()`. Evidência: `site/src/lib/storage/signed-url.ts`.
- Catálogo, admin e hero assinam somente a capa; detalhe assina a galeria inteira. Falha de assinatura resulta em placeholder, sem expor path ou erro interno. Evidência: `site/src/lib/listings/covers.ts`, `queries.ts`, `home-hero.ts`.

## Exibição atual

- O detalhe público já aceita galeria e thumbnails, ordenada por capa e posição, mas não possui administração de fotos: `site/src/components/listings/listing-gallery.tsx`.
- Cards e catálogo usam capa ou placeholder local: `site/src/components/listings/listing-cover-image.tsx` e `listing-photo-placeholder.tsx`.
- O painel já identifica anúncios com/sem foto e assina capas para preview, mas não oferece upload, seleção de capa, reordenação nem exclusão: `site/src/lib/admin/queries.ts`.
- O hero persistido aponta para mídia **exclusiva** do slot (`highlight_storage_path` / bucket `home-highlights`). Sem imagem própria → placeholder da seção. **Não** usar capa/galeria do anúncio. Evidência atualizada: `home-hero.ts`, `home-highlight-image.ts`, migration `20260724180000_home_highlight_media_independence.sql`. (A nota antiga “sem `image_id` usa capa” ficou obsoleta pela independência de mídia.)

## Dependências de ciclo de vida

- `draft` e `archived` não são legíveis publicamente; `published` é legível. O catálogo ainda restringe a `available|reserved`; detalhe publicado pode incluir `sold`. Evidência: `docs/STATUS-BEHAVIOR.md` e `site/src/lib/listings/public-filters.ts`.
- Archive é a exclusão operacional; o Bloco 3 não implementa `DELETE` de listing. Duplicação cria novo draft e deliberadamente não copia fotos, hero, publicação, reserva, venda ou arquivamento. Evidência: `docs/PART-5-2-BLOCK-3-CRUD.md` e `site/src/app/admin/listing-actions.ts`.
- A validação de publicação atual exige título, slug, descrição, cidade, preço/“consulte” e detalhe do tipo. Máquinas exigem categoria; rurais usam `property_type`/área e não devem ser bloqueados por categoria legada. Foto foi deliberadamente adiada nos Blocos 2 e 3. Evidência: `20260721143000_rural_classification_publish_rules.sql`.

# 3. Resultado da validação das migrations (per migration: name, order, applied?, validated?, deps, errors, warnings — no false applied claims)

## Ambiente e método

- Docker local estava disponível (Engine `29.6.2`) e o CLI local do projeto respondeu como `2.109.1`; não foi usado CLI remoto.
- `npx supabase start` confirmou instância local já em execução. Em seguida, foi executado `npx supabase db reset --local`.
- O reset local recriou o banco, aplicou as 13 migrations em ordem e carregou `supabase/seed.sql`, com saída bem-sucedida. Isso valida aplicação **somente local**; não demonstra estado nem aplicação em ambiente remoto.
- Executados com sucesso: `supabase/tests/block2_rls_policy_tests.sql` (via `psql` no container local) e `npm run test:db-crud` / `block3_crud_tests.sql`.
- A tentativa pela subcomando `supabase db query --local --file` falhou por limitação do executor (“multiple commands into a prepared statement”); não é falha SQL da suíte. A mesma suíte foi então executada pelo `psql` local e passou.
- `rls_policy_tests.sql` e `status_and_integrity_tests.sql` são roteiros comentados, sem asserts executáveis. Não foram marcados como passados.

| Ordem | Migration | Aplicada? | Validada? | Dependências | Erros | Avisos |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `20260718120000_extensions_and_enums.sql` | Sim, no reset local | Aplicação local bem-sucedida | PostgreSQL, `pgcrypto` | Nenhum | `pgcrypto` já existia; aviso esperado |
| 2 | `20260718120100_profiles_and_admin.sql` | Sim, no reset local | Indiretamente por RLS local | 1; `auth.users`; `set_updated_at()` | Nenhum | `DROP TRIGGER IF EXISTS` em objetos novos é esperado |
| 3 | `20260718120200_catalog_tables.sql` | Sim, no reset local | Indiretamente por CRUD/locking local | 1–2 | Nenhum | Avisos de triggers inexistentes em banco recriado são esperados |
| 4 | `20260718120300_rls_policies.sql` | Sim, no reset local | Substituída/hardened pela 11; leitura estática e reset OK | 2–3 | Nenhum | Policies iniciais são depois removidas/substituídas |
| 5 | `20260718120400_storage.sql` | Sim, no reset local | Aplicação do bucket/policy validada; sem upload real | 3–4; schema `storage` | Nenhum | Não prova upload, bytes mágicos ou objeto real |
| 6 | `20260718120500_function_grants_hardening.sql` | Sim, no reset local | Indiretamente por RLS local | funções 1–4 | Nenhum | Sem teste unitário dedicado de todas as grants |
| 7 | `20260721140000_roles_and_catalog_lifecycle.sql` | Sim, no reset local | Aplicação local bem-sucedida | enum `user_role` da 1 | Nenhum | `ALTER TYPE ... ADD VALUE` é não reversível por rollback simples |
| 8 | `20260721140050_catalog_lifecycle_functions.sql` | Sim, no reset local | RLS/locking/publish testados localmente | 7 commitada; tabelas 2–3 | Nenhum | Separação correta do enum foi necessária e respeitada |
| 9 | `20260721140100_hero_contact_and_activity.sql` | Sim, no reset local | Teste Block 2 cobre slots/atividade | 3, `listing_photos`, 8 | Nenhum | Avisos de triggers inexistentes são esperados |
| 10 | `20260721140200_block2_rls_and_function_hardening.sql` | Sim, no reset local | Teste Block 2 cobre matriz de papéis | 8–9; policies antigas | Nenhum | Remove escrita Storage de propósito; não é defeito |
| 11 | `20260721140300_listing_unpublished_activity.sql` | Sim, no reset local | Aplicação local bem-sucedida | enum de atividade da 9 | Nenhum | Sem assert dedicado para a nova label |
| 12 | `20260721141000_atomic_listing_draft_saves.sql` | Sim, no reset local | `block3_crud_tests.sql` passou | 3, 8, 10 | Nenhum | `DROP CONSTRAINT IF EXISTS` esperado em banco limpo |
| 13 | `20260721143000_rural_classification_publish_rules.sql` | Sim, no reset local | Aplicação local bem-sucedida | 12 redefine função | Nenhum | Falta teste local dedicado a publicação rural sem categoria |

**Cobertura efetivamente evidenciada:** o teste Block 2 exercitou slot de hero, versão em alteração/no-op, publicação, RLS de user/editor/admin, ausência de hard-delete, contato, activity log e visibilidade pública; o teste Block 3 exercitou save autorizado, conflito otimista, rollback de falha no detalhe, preço “consulte”, duplicação de detalhe e negação a usuário comum. Não há evidência de teste de upload, objeto Storage real, assinatura de bytes, delete/reorder de fotos ou regra final de foto, pois essas funções ainda não existem.

# 4. Contrato de upload proposto

## Pré-condições

1. A Server Action recebe apenas `listingId`, `File` e, opcionalmente, `altText`; não aceita `storagePath`, `position`, `isCover`, MIME confiado, extensão confiada, role nem tipo de anúncio do cliente.
2. Deve chamar `requireCatalogManager()` e reconsultar o listing pelo `id`; o RLS ainda é a barreira final.
3. O listing pode ser draft, published ou archived para leitura administrativa; a política de produto precisa decidir se upload em archived é permitido. Recomendação: permitir somente draft/published, negar archived com mensagem segura.

## Entrada e saída

| Item | Contrato |
| --- | --- |
| Tipos aceitos | JPEG, PNG e WebP, simultaneamente por MIME declarado, assinatura real e parser mínimo do formato |
| Limite | até 5 MiB; conferir `file.size` antes de `arrayBuffer()` e manter igual ao bucket |
| Nome | UUID gerado no servidor; extensão derivada do tipo validado |
| Caminho | `${listingId}/${uuid}.${ext}`; UUID canônico do listing e UUID v4 do objeto |
| Texto alternativo | trim, opcional, máximo proposto 180 caracteres; fallback público é o título do anúncio |
| Resposta | união segura: sucesso com `photo{id, position, isCover, altText, signedPreviewUrl?}`; falha com `forbidden`, `not_found`, `invalid_file`, `too_large`, `conflict` ou `storage_error` |
| Não retornar | erro bruto de Storage/Postgres, URL pública, credencial, path arbitrário fornecido pelo cliente |

## Sequência e compensação

1. Autorizar e ler listing; validar limite, MIME declarado, magic bytes e dimensões antes de escrever.
2. Obter lock/serialização da galeria no banco e calcular posição/capa no servidor, não no browser.
3. Fazer upload no `listing-images` no path gerado, sem `upsert`.
4. Persistir metadado e invariantes de galeria por RPC transacional, incluindo capa inicial e posição.
5. Se a persistência falhar depois do upload, remover exatamente o path gerado. Se a remoção compensatória falhar, registrar somente identificador técnico seguro no log operacional e deixar objeto elegível para reconciliador local/administrativo; nunca anunciar sucesso.
6. Revalidar somente rotas públicas/admin afetadas depois do commit lógico.

Storage e Postgres não compartilham transação. “Atômico” aqui significa transação para metadados + compensação comprovável para objeto; não se deve prometer atomicidade distribuída.

# 5. Modelo de segurança

## Autorização e políticas propostas

- A UI não concede permissão. Toda ação usa `requireCatalogManager()` e a credencial de sessão do usuário; `service_role` não é necessário nem aceitável no browser.
- Criar policies separadas e mínimas no futuro para `storage.objects` de `INSERT` e `DELETE`, ambas limitadas a `bucket_id = 'listing-images'`, `can_manage_catalog()` e primeiro segmento UUID pertencente a listing existente. Não reabrir `UPDATE`: objeto é imutável; substituir imagem significa criar novo objeto e remover o antigo.
- Criar `DELETE` somente para `listing_photos` de catalog manager, preferencialmente mediado por RPC para preservar capa/ordem/publicação. A policy não substitui invariantes de domínio.
- Leitura pública permanece a policy existente para listing publicado; drafts/archived seguem sem leitura anônima. URLs assinadas continuam emitidas no servidor e de curta duração.

## Ameaças e controles

| Ameaça | Controle |
| --- | --- |
| MIME forjado / HTML renomeado | MIME declarado + magic bytes + extensão derivada do formato real; rejeitar divergência |
| PNG/JPEG/WebP malformado ou “decompression bomb” | tamanho máximo antes de ler, parser limitado para dimensões, limite de pixels proposto e timeout/memória sem decode ilimitado |
| IDOR por `listingId`/path | reconsulta autorizada do listing; path nunca vem do cliente; RLS de banco e Storage |
| sobrescrita de arquivo | UUID server-side e `upsert: false` |
| path traversal / pasta cruzada | não aceitar nome/path; gerar path exclusivamente a partir do UUID validado |
| escalada de papel | usar `can_manage_catalog()` sem parâmetro de usuário e manter `profiles` sem policy de mudança de role |
| vazamento de draft por URL | bucket privado, policy publicada, helper recusa anúncio não publicado no modo público |
| URL assinada em cache compartilhado | TTL curto, `Cache-Control: private, no-store` para resposta de ação/rota que a emita; nunca `getPublicUrl()` |
| alteração concorrente de galeria | RPC com lock de fotos/listing; versão esperada ou versão devolvida ao cliente |
| órfãos Storage/metadados | compensação de upload, delete em duas etapas e tarefa de reconciliação somente administrativa |
| apagar capa/hero | seleção transacional de nova capa; FK do hero já faz `SET NULL`, e o próximo fallback é determinístico |

# 6. Modelo de dados necessário

## Alteração aditiva proposta

Uma única migration futura de mídia deve preservar `listing_photos` e acrescentar apenas invariantes/capacidades necessárias:

1. Funções/RPCs `append_listing_photo`, `set_listing_photo_cover`, `reorder_listing_photos` e `prepare_listing_photo_delete`/`finalize_listing_photo_delete`, todas autorizadas por `can_manage_catalog()`, com `SET search_path = public`, grants mínimos e erros seguros.
2. `append_listing_photo` deve atribuir `position = max(position)+1` sob lock e marcar a primeira foto como capa. Não confiar em `position`/`is_cover` enviados pelo cliente.
3. `set_listing_photo_cover` deve trocar a capa como uma operação transacional (desmarca atual e marca alvo), mantendo a unicidade parcial.
4. `reorder_listing_photos` deve receber lista completa de IDs, verificar que é exatamente o conjunto de fotos do listing e gravar posições sem colisão temporária (offset temporário ou função SQL); depois normalizar de `0..n-1`.
5. Para delete seguro, recomendar estado operacional mínimo em `listing_photos` (`delete_requested_at` ou tabela de jobs) **somente se** a equipe quiser recuperação automática de falhas Storage. Alternativa de menor schema: executar remoção de Storage primeiro e então RPC de metadados, mantendo compensação de reupload impossível. A recomendação é estado/tarefa de reconciliação, pois a exigência inclui delete seguro.
6. A função de validação de publicação deve acrescentar `photo_required` quando não houver ao menos uma foto não pendente de exclusão. A trigger atual de listing não protege perda posterior de foto; portanto o RPC de delete também deve negar remoção da última foto de listing publicado.
7. Adicionar ações de atividade específicas a `admin_activity_action` (`listing_photo_uploaded`, `listing_photo_deleted`, `listing_photo_cover_changed`, `listing_photos_reordered`) e registrá-las sem path, URL ou metadado de arquivo bruto.

Não é recomendável armazenar bytes, URL assinada, MIME declarado do cliente, nome original ou dados EXIF no banco.

# 7. Regra de publicação

## Regra proposta

- Máquina: publicação exige requisitos atuais do Bloco 3 **e** pelo menos uma foto persistida e elegível.
- Imóvel rural: publicação exige requisitos atuais rurais (incluindo detalhe rural válido, sem categoria legada obrigatória) **e** pelo menos uma foto persistida e elegível.
- Erro canônico: `photo_required`. A UI futura pode apresentar “Adicione pelo menos uma foto antes de publicar”, mas a autoridade é SQL/RPC.
- Cover não é requisito independente: a primeira foto inserida torna-se capa; a operação de capa garante que a galeria não fique sem capa quando houver fotos.
- Não retroagir automaticamente sobre anúncios já publicados sem foto no momento da migration. A regra deve ser aplicada nas transições futuras para `published`; a equipe deve decidir separadamente se anúncios legados são bloqueados ao editar.
- Não permitir apagar a última foto de listing publicado. Para remover todas, o operador primeiro despublica (vai a draft), remove fotos e só republica após novo upload.

Isso substitui conscientemente a postergação dos Blocos 2/3 sem repetir seus requisitos atuais. Evidência da postergação: `docs/PART-5-2-BLOCK-2-SCHEMA.md` e `docs/PART-5-2-BLOCK-3-CRUD.md`.

# 8. Galeria administrativa

Sem mudar a UI agora, o contrato de futura superfície administrativa deve conter:

- lista ordenada por `position`, com preview assinado administrativo, status de capa e texto alternativo;
- upload múltiplo serializado por listing, com resultado individual por arquivo e sem falso sucesso parcial;
- ação “Definir como capa”, reordenação acessível por botões/teclado além de drag-and-drop, e campo de alt;
- exclusão com confirmação que informa a consequência: troca de capa, limpeza de `home_hero_slots.image_id`, ou bloqueio por ser última foto de anúncio publicado;
- refresh da `version` do listing após mutações de foto, se o Bloco 8 vier a consolidar concorrência em um único token de listing;
- nenhuma alteração de layout de catálogo/detalhe, hero ou formulários do Bloco 3 nesta fase.

# 9. Estratégia de processamento de imagem (compare options, recommend)

## Estado observado

`sharp` aparece no `package-lock.json` como dependência transitiva de Next.js, mas não está declarado em `package.json` como dependência direta do app. Não é seguro nem aceitável importar uma dependência transitiva como contrato de produto. Não há biblioteca de magic bytes declarada.

| Opção | Fluxo | Vantagens | Riscos/custo |
| --- | --- | --- | --- |
| A — validação server-side sem transcodificação | Server Action lê cabeçalho limitado, valida JPEG/PNG/WebP, tamanho/dimensões, armazena o original permitido | Sem biblioteca nova; preserva escopo; reduz CPU/memória; implementável com validação explícita | Arquivos podem chegar grandes para visualização, EXIF pode permanecer, sem variantes WebP/AVIF |
| B — processamento com `sharp` declarado diretamente | Decode, remove metadados, redimensiona e gera variantes antes de Storage | Melhor consistência, privacidade de EXIF e performance de delivery | Nova dependência/binário, maior superfície de DoS, mais testes e decisão de infraestrutura; fora deste planejamento sem aprovação |
| C — transformação gerenciada por Storage/CDN | original validado + URL de transformação | Menor CPU no servidor app | Depende de plano/feature de plataforma, cache e contrato externo; não elimina validação de origem |

**Recomendação para 4.1–4.6: Opção A.** Validar formato real, tamanho e dimensões no servidor, descartar nome original e não processar/transcodificar. É suficiente para upload seguro inicial e não instala bibliotecas. Registrar como decisão pendente se performance, EXIF ou formatos responsivos exigirem a Opção B/C em bloco posterior.

# 10. Arquivos previstos | Arquivo | Criar/alterar | Objetivo | Risco |

| Arquivo | Criar/alterar | Objetivo | Risco |
| --- | --- | --- | --- |
| `site/supabase/migrations/<timestamp>_listing_media_workflows.sql` | Criar | policies Storage, RPCs/invariantes, regra `photo_required`, ações de auditoria | Alto: RLS, concorrência, consistência com hero |
| `site/supabase/tests/block4_media_workflows_tests.sql` | Criar | asserts de banco/RLS para capa, ordem, delete e publicação | Alto: falso positivo se não executar local |
| `site/src/lib/media/image-validation.ts` | Criar | allowlist, magic bytes, limite/dimensões e tipos seguros | Alto: parser incompleto/DoS |
| `site/src/lib/media/listing-photo-contract.ts` | Criar | contratos de entrada/saída e limites compartilhados | Médio: divergência app/SQL |
| `site/src/app/admin/listing-media-actions.ts` | Criar | Server Actions de upload/capa/reorder/delete e compensação | Alto: órfãos, autorização, exposição de erro |
| `site/src/lib/storage/signed-url.ts` | Alterar somente se necessário | preservar helper e adicionar preview administrativo estritamente autorizado | Médio: vazamento de draft por URL |
| `site/src/lib/admin/queries.ts` | Alterar | carregar metadados/preview administrativo da galeria | Médio: N+1 e URLs expiradas |
| `site/src/components/admin/listing-media-manager.tsx` | Criar | futura galeria administrativa acessível | Médio: não alterar UI fora do escopo |
| `site/src/components/admin/listing-form.tsx` | Alterar apenas em fase aprovada | inserir ponto de entrada sem refatorar Bloco 3 | Alto: regressão de autosave/form |
| `site/src/types/database.ts` | Alterar via geração local após migration | refletir schema real, nunca editar manualmente | Médio: diff gerado deve ser revisado |
| `site/src/lib/listings/queries.ts`, `covers.ts`, `detail-mappers.ts` | Alterar somente se contrato exigir | manter ordenação e assinatura compatíveis | Médio: regressão pública |
| `site/scripts/run-block4-db-tests.mjs` | Criar | executar SQL local via container de modo repetível | Baixo: acoplamento ao nome local de container |
| `docs/PART-5-2-BLOCK-4-IMPLEMENTATION.md` | Criar ao concluir | evidência factual de execução/decisões | Médio: não antecipar resultados |

# 11. Plano de implementação 4.1–4.6 with objective/files/migrations/tests/acceptance/deps/risk each

## 4.1 — Invariantes e autorização de mídia

- **Objetivo:** formalizar Storage write mínimo, modelo de foto, auditoria e regra de publicação em SQL.
- **Arquivos:** migration de mídia; `block4_media_workflows_tests.sql`; tipos gerados.
- **Migrations:** uma migration aditiva posterior à `20260721143000`, sem editar migrations existentes.
- **Testes:** policies para anon/user/editor/admin; padrão path; primeira capa; `photo_required` máquina/rural; transição publish; delete da última foto publicada.
- **Aceite:** editor/admin autorizados por `can_manage_catalog()` conseguem executar somente as operações permitidas; anônimo/user não; publicação falha sem foto para ambos os tipos.
- **Dependências:** migrations 1–13 aplicadas localmente; decisão de delete em duas etapas.
- **Risco:** policy de Storage ampla, race em primeira capa ou mudança retroativa em anúncio legado.

## 4.2 — Validação de arquivo e contrato server-side

- **Objetivo:** implementar contrato de entrada seguro sem UI e sem escrever Storage ainda.
- **Arquivos:** `src/lib/media/image-validation.ts`, `listing-photo-contract.ts`, testes unitários correspondentes.
- **Migrations:** nenhuma.
- **Testes:** JPEG/PNG/WebP válidos; MIME/extensão divergentes; bytes inválidos/truncados; arquivo >5 MiB; dimensões excessivas; alt vazio/limite.
- **Aceite:** validação deriva tipo/extensão somente do conteúdo real e produz erro seguro, sem segredo nem path.
- **Dependências:** limites aprovados; runtime Node confirmado.
- **Risco:** parser caseiro incompleto. Rejeitar formato ambíguo é preferível a aceitar arquivo desconhecido.

## 4.3 — Upload server-side e compensação

- **Objetivo:** escrever um objeto imutável validado e persistir metadado/posição/capa com compensação.
- **Arquivos:** `listing-media-actions.ts`, contratos, queries administrativas e testes.
- **Migrations:** usa RPCs/policies da 4.1; nenhuma migration adicional salvo decisão de job de órfão.
- **Testes:** não autorizado; listing inexistente; upload válido; primeira foto vira capa; falha de metadata remove objeto; falha de Storage não cria metadado; concorrência de dois uploads.
- **Aceite:** nenhuma URL pública; path gerado pelo servidor; sucesso só após objeto e metadado consistentes; falhas não são declaradas sucesso.
- **Dependências:** 4.1 e 4.2.
- **Risco:** ausência de transação distribuída e limites de memória em Server Action.

## 4.4 — Capa, ordem e galeria administrativa

- **Objetivo:** expor operações de capa/reordenação e dados de galeria para admin, preservando componentes públicos.
- **Arquivos:** manager administrativo futuro, Server Actions, queries/tipos estritamente necessários.
- **Migrations:** RPC de reorder/capa da 4.1.
- **Testes:** troca de capa; reordenação com conjunto válido/inválido; posições contíguas; concorrência; hero com `image_id` preservado/limpo conforme foto.
- **Aceite:** uma única capa por listing com fotos; ordem no admin coincide com detalhe; operação acessível sem drag obrigatório.
- **Dependências:** 4.3, previews assinados administrativos.
- **Risco:** colisão de índice `(listing_id, position)` e regressão de URLs expiradas.

## 4.5 — Exclusão segura e reconciliação

- **Objetivo:** remover metadado/objeto sem quebrar capa, hero, publicação ou deixar falha silenciosa.
- **Arquivos:** actions/RPCs de delete, possível job/reconciliador, testes SQL/integrados e doc operacional.
- **Migrations:** estado/tabela de exclusão pendente apenas se a decisão 4.1 aprovar; policies DELETE de Storage.
- **Testes:** delete não autorizado; delete de capa com sucessora; delete de foto escolhida no hero; bloqueio da última em published; falha Storage; retry/reconciliação de órfão.
- **Aceite:** exclusão mantém invariantes; não há delete de listing; erro preserva trilha operacional segura.
- **Dependências:** 4.1, 4.3, decisão de compensação.
- **Risco:** eventual consistência entre Storage e Postgres.

## 4.6 — Integração de publicação e gate final

- **Objetivo:** conectar a regra de foto à transição já existente, executar matriz local e documentar evidências.
- **Arquivos:** alterações mínimas em ações/revisão do Bloco 3 apenas para exibir erro devolvido; testes DB e docs de implementação.
- **Migrations:** nenhuma, se 4.1 já alterou a função de validação.
- **Testes:** máquina e rural com/sem foto; publish/re-publish; archive/restore; duplicate sem fotos continua draft; catálogo/detalhe/hero apenas com URLs assinadas; regressão Block 2/3.
- **Aceite:** servidor/SQL bloqueiam publicação sem foto independentemente da UI; bloco 3 permanece fonte de verdade para demais regras.
- **Dependências:** 4.1–4.5 e ambiente local executável.
- **Risco:** tratamento inadequado de anúncios publicados legados sem foto.

# 12. Matriz de testes

| Área | Caso | Esperado | Nível |
| --- | --- | --- | --- |
| Magic bytes | JPEG, PNG, WebP válidos | tipo e extensão derivados corretamente | unitário |
| Magic bytes | MIME falso, HTML, SVG, truncado | rejeição segura | unitário |
| Limites | 5 MiB, >5 MiB, dimensões/pixels máximos | limiar aceito; excesso negado | unitário |
| Autorização app | anônimo/user tenta upload | `forbidden`, sem objeto/metadado | action/integrado |
| Autorização RLS | anon/user tenta `storage.objects` e `listing_photos` | negado | SQL local |
| RBAC | editor/admin executam fluxo permitido | permitido conforme policy | SQL local |
| Path | cliente envia path/nome malicioso | ignorado; path server-side UUID | action |
| Upload | primeiro arquivo válido | posição 0 e capa | SQL + integrado |
| Upload concorrente | duas requisições simultâneas | posições únicas, uma capa | SQL/integrado |
| Compensação upload | metadado falha após objeto | tentativa de remoção do objeto, falha não vira sucesso | integrado com mock/local |
| Capa | mudar capa | exatamente uma `is_cover` | SQL |
| Reordenação | permutação válida | `0..n-1`, ordem pública/admin igual | SQL + componente |
| Reordenação | IDs duplicados/estranhos/incompletos | rejeição, sem mutação parcial | SQL |
| Delete | foto comum | objeto e metadado removidos/estado final consistente | integrado |
| Delete | capa com outra foto | sucessora torna-se capa | SQL |
| Delete | foto referida por hero | `image_id` fica nulo e fallback é seguro | SQL + query |
| Delete | última foto de published | negado com erro de domínio | SQL |
| Publicação | máquina sem foto | `photo_required` | SQL/action |
| Publicação | rural sem foto, sem categoria legada | somente `photo_required` se demais dados válidos | SQL/action |
| Publicação | ambos com foto e dados válidos | publicação permitida | SQL/action |
| Lifecycle | archive/draft | nada público; URL pública não emitida | RLS + helper |
| Assinatura | draft/archived no modo público | `not_public`; admin conforme gate | integrado |
| Assinatura | TTL/cabeçalhos | curta duração, resposta privada | integrado |
| Regressão Block 2 | roles, hero, audit, locking | suíte existente passa | SQL local |
| Regressão Block 3 | CRUD atômico, conflito, preço, duplicação | suíte existente passa | SQL local |
| Performance | galeria de limite máximo de fotos | sem N+1 inaceitável, limites definidos | integração/manual |

# 13. Riscos e decisões pendentes

1. **Quantidade máxima de fotos por anúncio:** não está definida. Proposta inicial: decidir antes da 4.1 e impor em RPC, não só em UI.
2. **Dimensões/pixels máximos:** tamanho de byte não limita bomba de descompressão. Definir limite de pixels e dimensões aceitas.
3. **Legado publicado sem foto:** escolher entre grandfathering em leitura, bloqueio ao próximo publish, ou saneamento administrativo. Recomenda-se não despublicar automaticamente.
4. **Archived:** decidir se editor pode adicionar fotos a archived; recomendação é negar e exigir restore para draft por coerência operacional.
5. **Delete resiliente:** decidir entre compensação simples e estado/job de exclusão pendente. A exigência de delete seguro favorece job/reconciliação, com custo de schema/operacional.
6. **Processamento:** Opção A é adequada agora; remoção de EXIF, variantes e transcodificação exigem bloco/decisão posterior.
7. **RLS Storage:** a policy baseada em pasta UUID deve testar path inválido/malformado para que cast não gere erro explorável.
8. **Tipos gerados:** `src/types/database.ts` foi verificado contra migrations, mas toda alteração futura deve ser regenerada do banco local após reset, não editada manualmente.

# 14. Bloqueios

Não há bloqueio técnico para iniciar a Fase 4.1: Docker, Supabase local, migrations e as suítes executáveis dos Blocos 2/3 funcionaram localmente.

Há decisões de produto/arquitetura que devem ser fechadas antes de codificar:

- máximo de fotos;
- dimensões/pixels máximos;
- tratamento de listing publicado legado sem foto;
- modelo de exclusão resiliente;
- se upload em archived é proibido (recomendado).

Os roteiros `site/supabase/tests/rls_policy_tests.sql` e `status_and_integrity_tests.sql` ainda não são automáticos; devem ser convertidos em asserts antes de serem usados como gate de validação.

# 15. Estado final do repositório

```text
Branch: master
HEAD: a0c898b feat: add secure catalog management workflows
Working tree: relatório de planejamento adicionado; nenhuma alteração de aplicação, migration, UI ou .env.local
Arquivos alterados: docs/PART-5-2-BLOCK-4-PHASE-4-0-TECHNICAL-PLAN.md
Migrations aplicadas: 13/13 somente no Supabase local via `npx supabase db reset --local`; ambiente remoto não consultado nem alterado
Testes executados: block2_rls_policy_tests.sql (passou via psql local); npm run test:db-crud / block3_crud_tests.sql (passou); roteiros rls_policy_tests.sql e status_and_integrity_tests.sql não executáveis, não validados
Push realizado: não
```

**Primeiro passo exato da etapa 4.1 (não executado):** criar uma migration aditiva posterior a `20260721143000_rural_classification_publish_rules.sql` que defina as invariantes/RPCs de `listing_photos`, as policies mínimas de escrita em `storage.objects` para `listing-images` e acrescente `photo_required` à validação de publicação de máquinas e imóveis rurais.
