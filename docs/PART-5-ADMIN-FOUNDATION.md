# Parte 5.1 — Fundação do painel administrativo

## Parte 5.2 — Block 1 fechado

O Block 1 refinou a interface operacional de leitura, sem iniciar capacidades
de escrita. A revisão visual aprovada consolida o dashboard em quatro
contagens objetivas e pendências acionáveis, tabelas e filtros mais compactos,
um modal acessível de “Novo anúncio” que declara o limite da etapa, e uma
prévia de dois destaques da Home com ações explicitamente indisponíveis.

`AdminShell` passou a centralizar a navegação desktop e o drawer mobile; o
modal e o drawer usam portal, foco inicial e de retorno, Escape, contenção de
foco e bloqueio de scroll. `AdminAccessDenied` dá uma saída segura para contas
sem permissão, com logout e retorno ao site. Nenhuma alteração de schema,
migration, RLS, Supabase ou persistência foi incluída.

### Limites e Block 2

O Block 2 começa somente com a decisão e a auditoria das mutações: cadastro,
edição, upload, exclusão e seleção persistente de destaques. Inclui migration
de hero e tipos gerados, autorização por mutação, fallback público para
anúncios indisponíveis e consultas pagináveis no banco para filtros de
relações/foto. As ações visuais bloqueadas no Block 1 não implicam suporte de
backend.

## Objetivo e decisões de fechamento

A Parte 5.1 entrega uma base administrativa protegida e de leitura, para que a
equipe consiga conferir o estado do catálogo sem antecipar operações que ainda
dependem de produto, schema e autorização de escrita.

Decisões tomadas na revisão:

- manter cada tela com um único trabalho: visão geral, inspeção de imóveis,
  inspeção de máquinas ou prévia do hero;
- mostrar somente contagens e avisos obtidos das consultas reais; não criar
  métricas de audiência, conversão ou saúde operacional;
- orientar o próximo passo com texto concreto e bloquear visualmente o que é
  Parte 5.2, em vez de simular ações de cadastro/edição;
- preservar a navegação já estabelecida e aplicar apenas ajustes funcionais de
  baixo risco. Não há redesign, migration, mudança de RLS ou fluxo de escrita.

## Rotas e proteção

- `/admin`: visão geral do catálogo.
- `/admin/imoveis`: imóveis rurais com filtros e paginação.
- `/admin/maquinas`: máquinas com filtros e paginação.
- `/admin/destaques`: prévia somente-leitura dos destaques da Home.

`site/src/app/admin/layout.tsx` é o limite autoritativo de todas as rotas acima:
usa `requireAdmin()` no servidor. Sem sessão, redireciona para
`/login?next=/admin`; uma sessão sem o papel de administrador recebe acesso
negado; um administrador recebe o `AdminShell`. O proxy continua sendo somente
uma otimização de navegação, não uma decisão de autorização.

## Arquitetura e componentes

As consultas ficam em `site/src/lib/admin/queries.ts` e usam o cliente server
anon, sujeito a RLS e `is_admin()`. Não há `service_role` no navegador.
`AdminShell` concentra sidebar desktop e drawer mobile, com foco inicial e de
retorno, Escape, foco contido e bloqueio de scroll. Os componentes
reutilizáveis incluem estatísticas, badges, tabela, filtros, estado vazio e
paginação. Os alvos de toque e ações principais têm altura mínima de 44 px,
foco visível e rótulos sem depender apenas de cor.

As aliases `AdminSidebar`, `AdminHeader`, `AdminTable` e `AdminFilters` são
mantidas para o contrato da etapa.

## Dashboard e catálogos

O dashboard lê totais reais de anúncios, publicados, rascunhos e pendências.
Não há métricas inventadas de visita ou conversão. Mostra alterações recentes,
avisos de mídia e atalhos para a revisão do catálogo.

Os catálogos aceitam busca por título, publicação, status comercial, município
e foto. Imóveis também filtram por tipo; máquinas por categoria e marca.
Filtros usam query string GET e a paginação preserva os parâmetros ativos.
As tabelas escondem colunas secundárias em breakpoints menores, permanecem
roláveis horizontalmente e anunciam essa possibilidade ao leitor de tela.

## Revisão de clareza, confiança e movimento

### Aplicação do grill-me

Não havia uma decisão de produto materialmente aberta: o escopo proíbe escrita,
migration e RLS nesta parte. A decisão conservadora foi fechar a fundação como
leitura protegida e declarar cada limite no ponto em que ele aparece. Isso evita
uma pergunta artificial e reduz o risco de confundir planejamento com recurso
disponível.

### Aplicação revenue-centric para operação

Os princípios foram adaptados para eficiência operacional, sem persuasão:

- **“o dashboard responde o que faço agora”** direcionou os avisos de
  publicação e a lista de atualizados, em vez de encher a tela com gráficos;
- **valor antes de explicação** direcionou números reais, tabela e estado do
  catálogo antes dos textos de contexto;
- **fricção no lugar certo** mantém confirmação implícita para ações ausentes:
  cadastro, edição e seleção do hero são explicitamente bloqueados, prevenindo
  erro em vez de criar uma falsa chamada para ação;
- **disciplina de funcionalidades** manteve a interface em quatro destinos
  administrativos e não iniciou capacidade da Parte 5.2.

Não foram usados urgência, gamificação, escassez, oferta, preço ou qualquer
outro padrão de persuasão comercial.

### Aplicação Emil: hierarquia, feedback e motion

O menu ativo, estados hover/focus, feedback de pressionamento e transições de
cor dão confirmação imediata sem deslocar conteúdo. O drawer abre sem animação
posicional deliberadamente: é uma ação recorrente e o foco deve chegar nele sem
atraso. O botão de fechamento respeita `motion-reduce`, e interações repetidas
de filtros, paginação e teclado não recebem animação decorativa. As transições
se restringem a propriedades visuais baratas, com duração curta e foco visível.

### Aplicação viral-product-design, somente no contexto administrativo

Foram aplicados: um trabalho por tela, títulos e contagens concretas, conteúdo
antes da explicação, próxima ação clara, baixa competição visual e copy
específica sobre limites. Foram descartados por não serem apropriados para um
painel interno: linguagem emocional de venda, paywall/preço, compartilhamento,
OG, prova social, comparativo com concorrentes e mecânicas de viralidade.
Segurança, verdade e acessibilidade prevalecem sobre estética.

## Destaques da Home e migration

Não foi criada migration nesta etapa. A seleção de hero é uma UI de
planejamento, não persiste alteração e limita visualmente a dois slots.

Para habilitar seleção e ordem manual na Parte 5.2, uma migration deverá
adicionar a `listings`:

- `featured_in_hero` (boolean);
- `hero_order` (integer);
- `hero_image_id` (referência opcional a `listing_photos.id`).

Até então a Home mantém a regra pública: slots persistidos com **imagem própria do destaque** (`home-highlights`), senão placeholder da seção — nunca capa/galeria do anúncio. Nenhuma política RLS
foi alterada nesta fundação (a independência de mídia veio depois; ver Bloco 5 §M).

## Verificação

`npm run test:admin` cobre os contratos de gate anônimo/não-admin/admin,
dashboard, filtros/paginação, bloqueio de rascunhos no público, ausência de
`service_role` em clientes, máximo de dois slots e acessibilidade do menu
mobile. `npm run test:app-auth-gate` usa cookies reais de teste sem imprimir
segredos e revalida usuário não-admin, administrador e logout.

O diretório `docs/part-5-review-evidence/` é ignorado pelo Git. As capturas
autenticadas devem ser geradas localmente com a conta de teste em
`.env.local`; credenciais, perfis do navegador, caches e evidências não entram
em commits.

## Evidência local

Capturar e revisar evidência autenticada com contas de teste existentes
continua pendente como atividade local; esta etapa não cria nem inventa
credenciais.
