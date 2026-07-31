# Parte 5.2 — Bloco 3: CRUD administrativo

## Rotas e acesso

- `/admin/imoveis/novo`, `/admin/imoveis/[id]/editar`
- `/admin/maquinas/novo`, `/admin/maquinas/[id]/editar`

O layout e todas as Server Actions usam `can_manage_catalog()` por
`requireCatalogManager()`: admin e editor podem operar o catálogo; anônimo é
redirecionado para login e usuário comum recebe acesso negado. Não há
`service_role` no cliente ou nas ações.

## Fluxo

O modal **Novo anúncio** abre a rota correspondente. A rota cria um rascunho
somente após a confirmação explícita, com slug aleatório único e auditável.
O formulário tem quatro passos: informações, características, contato e
revisão. Fotos não são uma etapa vazia: a revisão informa que esse trabalho é
do Bloco 4.

Campos enviados são uma lista permitida do schema. WhatsApp opcional remove
pontuação e aceita somente 10–15 dígitos. O contato global continua sendo o
fallback.

## Autosave e concorrência

O formulário mantém os valores entre etapas e salva rascunho no avanço ou
depois de 900 ms sem alteração. Uma edição real informa imediatamente
**Alterações pendentes**, depois **Salvando…**, **Salvo**, **Erro ao salvar** ou
**Conflito de edição**. Salvamentos sem alteração são ignorados; nunca há
publicação automática. Autosaves não criam ruído no histórico.

Os RPCs tipados `save_machine_listing_draft` e
`save_rural_listing_draft`, na migration
`20260721141000_atomic_listing_draft_saves.sql`, fazem a gravação da listagem e
do detalhe em uma única transação. Eles autorizam com
`can_manage_catalog()`, conferem o tipo e a `expected_version`, aceitam apenas
campos explicitamente declarados e retornam motivos seguros (`conflict`,
`forbidden`, `validation`) em vez de SQL para a interface. Um erro de detalhe
faz rollback da listagem. A listagem é atualizada uma única vez, portanto
`apply_listing_lifecycle_audit` incrementa `version` exatamente uma vez a cada
save bem-sucedido. O cliente só troca sua versão local após esse retorno.

## Características e preço

Para imóveis rurais, **Tipo de imóvel** é a única classificação visível e
persiste `rural_property_details.property_type` (`farm`, `homestead`,
`smallholding` ou `other`). A categoria antiga é metadado legado: continua
intacta nos registros existentes, mas não é uma segunda decisão nem requisito
para publicar imóvel rural. Máquinas continuam exigindo Categoria.

Máquinas agora expõem **Condição** em Características com os valores existentes
do enum: `used` (Usado), `refurbished` (Seminovo) e `like_new` (Novo). O valor é
carregado, preservado na edição e copiado pela duplicação existente; o RPC
também aplica uma allowlist.

O controle explícito **Consulte o valor** persiste `is_price_on_request`. Ao
ativá-lo, `price_cents` é nulo e o campo é desabilitado; o último valor fica
somente no estado local para uma eventual reversão. Ao desativá-lo, a revisão
exige preço para publicação. Registros antigos com preço nulo foram migrados
como “consulte”, preservando sua validade.

## Revisão e autosave

O formulário serializa saves em uma única fila: o avanço por **Continuar**
cancela o debounce, aguarda a gravação pendente e só troca de etapa após o RPC
retornar sucesso e a nova versão. Falha ou conflito mantém a etapa atual; uma
resposta tardia não sobrescreve dados digitados depois do envio. A revisão lê o
estado atual do formulário e compartilha as regras de pendência do cliente,
enquanto a validação de publicação do RPC segue como autoridade.

## Ciclo de vida e ações

As ações server-side suportam publicar (com
`listing_publish_validation_errors`), despublicar, arquivar, restaurar como
rascunho, alterar disponibilidade/reservado/vendido e duplicar como rascunho.
Vendido fica inelegível para o hero pelas regras já existentes. Arquivamento é
a alternativa à exclusão; não há DELETE. Despublicar recebeu a migration
aditiva `listing_unpublished`.

Cada alteração de negócio grava `record_admin_activity`; erros e conflitos não
simulam atividade. A duplicação não traz fotos, hero, publicação, reserva,
venda ou arquivamento.

## Lote

O painel permite publicar, despublicar, arquivar, restaurar e mudar o status
comercial de até 100 linhas. Cada linha valida autorização, tipo e versão no
servidor; o retorno informa quantas foram aplicadas e quantas falharam. As
linhas são deliberadamente independentes, pois não há RPC transacional no
schema do Bloco 2: uma linha inválida não desfaz as seguras.

Essa é uma limitação mantida: atomicidade global de lote segue fora de escopo.
Os retornos preservam a contagem de sucesso/falha e o motivo por linha,
incluindo conflito de versão.

## Limitações / Bloco 4

Ainda faltam upload server-side, validação de MIME/magic bytes, escrita
autorizada em Storage, galeria, capa, reordenação e a regra final de foto para
publicação. Até isso, fotos não bloqueiam publicar por decisão explícita do
Bloco 2.

## Teste local de banco

`npm run test:db-crud` executa `supabase/tests/block3_crud_tests.sql` no
Postgres local via Docker. A suíte cobre autorização por papel, save atômico e
rollback de falha, incremento único de versão e conflito, preservação de detalhe
na cópia, acesso negado a usuário comum e os dois caminhos de “Consulte o
valor”.
