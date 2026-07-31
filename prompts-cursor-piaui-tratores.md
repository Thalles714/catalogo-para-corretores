# Prompts para o Cursor (v2) — Catálogo de Máquinas Agrícolas + Fazendas/Sítios

> **O que mudou da v1 para esta v2:** a proposta comercial fechada com o cliente define
> stack **Next.js + TypeScript + Tailwind + Supabase**, hospedagem na **Vercel**
> (não mais PHP/MySQL/Hostgator), e o escopo real é **maior**: o catálogo cobre
> **máquinas agrícolas E fazendas/sítios** (imóveis rurais), com status
> disponível/reservada/vendida, categorias e marcas editáveis pelo painel,
> GA4/GTM/Meta Pixel/Google Ads, e um CRECI a exibir nos anúncios de imóvel.
> Se você já rodou a v1 no Cursor, recomendo rodar esta v2 por cima desde a Parte 0 —
> a estrutura de dados muda ao incluir imóveis.

> **Como usar:** cole cada bloco (PARTE 0 a PARTE 7) em uma conversa com o Agente do
> Cursor, **na ordem**, revisando o resultado antes de colar a próxima parte.

> Antes de começar, salve os arquivos de referência de design em:
> `C:\Users\Administrator\Projects\piaui\design-reference\design-system.html`
> `C:\Users\Administrator\Projects\piaui\design-reference\design-tokens.css`

**Dados fixos do negócio (use em todas as partes onde forem relevantes):**
- Nome/atividade: Imóveis Rurais — CRECI 0000/UF — Demonstração · Fazendas | Sítios | Máquinas Agrícolas
- WhatsApp: (00) 00000-0000
- Instagram: @catalogorural.demo

---

## PARTE 0 — Contexto geral, stack, análise de material e regras do projeto

```
Vou te passar o contexto completo de um projeto antes de começarmos a codar. Não crie
nenhum código ainda nesta etapa — quero só que você analise, planeje e documente.

CONTEXTO DO PROJETO
Site institucional + catálogo duplo para uma empresa do Piauí que atua em dois
segmentos:
1. Máquinas agrícolas usadas (tratores e implementos).
2. Fazendas e sítios (imóveis rurais) — a empresa possui registro CRECI 0000/UF — Demonstração.

Dados fixos do negócio, use-os no projeto (deixe como constantes fáceis de editar):
- WhatsApp: (00) 00000-0000
- Instagram: @catalogorural.demo
- CRECI: 0000/UF (deve aparecer de forma visível em qualquer anúncio/página de imóvel
  rural, é exigência legal de anúncios imobiliários no Brasil — pesquise a exigência
  exata do CRECI-PI para exibição em anúncios online e aplique)

OBJETIVOS DO SITE:
1. Funcionar como catálogo indexável no Google (SEO orgânico), tanto para máquinas
   quanto para imóveis rurais.
2. Funcionar como landing page de conversão para campanhas de Google Ads.
3. Ter uma landing page separada, mais enxuta, para tráfego vindo do Instagram
   (@catalogorural.demo).
4. Não ter carrinho/checkout — cada item (máquina ou imóvel) tem um botão que abre o
   WhatsApp ((00) 00000-0000) com uma mensagem pré-preenchida identificando
   automaticamente aquele item específico.
5. O cliente (leigo em tecnologia) precisa conseguir cadastrar, editar e remover
   itens sozinho — de ambos os tipos (máquina e imóvel) — com frequência.
6. Painel admin com login protegido por e-mail/senha.
7. Cada item pode ter um status: disponível, reservada ou vendida — editável pelo
   painel, refletindo automaticamente no site público (ex.: badge visual, ou some da
   listagem principal, conforme decidirmos na Parte 2).
8. Categorias e marcas devem ser cadastráveis pelo próprio painel, sem precisar mexer
   em código para adicionar uma nova.

STACK DEFINIDA (não é sugestão, é o que foi vendido e cobrado na proposta comercial
— siga rigorosamente):
- Next.js (App Router) + TypeScript.
- Tailwind CSS para estilos.
- Supabase como backend: Postgres (banco de dados), Supabase Auth (login do admin),
  Supabase Storage (upload/armazenamento de fotos).
- Deploy na Vercel, usando os planos gratuitos de Vercel e Supabase enquanto o uso
  permitir (qualquer necessidade de upgrade para plano pago deve ser sinalizada antes
  de ser feita, nunca decidida sozinho).
- Google Analytics 4, Google Tag Manager, Google Ads (conversão de clique no
  WhatsApp) e Meta Pixel fazem parte do escopo contratado — deixe pontos de
  integração claros desde já (mesmo que os IDs reais só cheguem depois, vindos do
  cliente).

MODELAGEM DE DADOS (ponto crítico desta etapa — pense com cuidado):
Como temos dois tipos de item (máquina e imóvel rural) que compartilham bastante
comportamento (galeria de fotos, status, categoria, botão de WhatsApp, SEO por
página própria) mas têm campos técnicos diferentes, projete um modelo no Postgres/
Supabase que evite duplicar toda a lógica de catálogo. Sugestão de abordagem (avalie
e ajuste como achar tecnicamente melhor, mas justifique a escolha):
- Uma tabela "listings" com campos comuns a qualquer item: id, tipo ('maquina' |
  'imovel'), título, categoria, status (disponivel/reservada/vendida), preço
  (nullable — se nulo, exibir "Consulte o valor"), descrição, localização/cidade,
  destaque (boolean), slug (para URL amigável), criado_em.
- Uma tabela "listing_photos" (ou bucket do Supabase Storage + tabela de referência)
  para as fotos de cada listing, com campo de ordem para permitir reordenar.
- Um campo de especificações flexível (ex.: JSONB) ou tabelas de atributos
  específicas por tipo, cobrindo: para máquina — marca, modelo, ano, horas de uso,
  potência, tração; para imóvel — tipo de imóvel (fazenda/sítio/chácara), área em
  hectares, benfeitorias, disponibilidade de água/energia, distância da cidade mais
  próxima.
- Tabelas simples de "categorias" e "marcas" (para máquinas) editáveis pelo painel.

REFERÊNCIAS VISUAIS E DE NAVEGAÇÃO (apenas inspiração de UX, não copiar código):
- https://www.popagro.com.br/produtos/maquinas-agricolas/tratores — página de
  produto simples e direta.
- https://www.mfrural.com.br/busca/trator/estado/maranhao — listagem/busca com
  filtros.

DIRETRIZ DE DESIGN (importante):
Antes de gerar qualquer estilo, abra e leia:
- C:\Users\Administrator\Projects\piaui\design-reference\design-system.html
- C:\Users\Administrator\Projects\piaui\design-reference\design-tokens.css
Esses arquivos são de OUTRO cliente (uma marca de café) — não copie as cores. Extraia
apenas a METODOLOGIA de organização em tokens (cor, tipografia fluida, espaçamento,
raio, sombra, motion) e o padrão de nomenclatura das variáveis. O design system real
deste projeto será criado do zero na Parte 1, com paleta derivada das logos do
cliente.

LOGOS DO CLIENTE:
Analise os arquivos em: C:\Users\Administrator\Projects\piaui\logo
Identifique cores predominantes, estilo visual, e elementos gráficos recorrentes.

BRIEFING DE TOM (do cliente, textualmente): "Quero algo que não polua, simples mas
bem sofisticado, sem ser grosseiro demais." / "Interface simples, mas que o cliente
leigo olhe sem ficar perdido."

MATERIAL DE REFERÊNCIA TÉCNICA (leia antes de decidir convenções de código):
Acesse e leia todo o conteúdo de:
C:\Users\Administrator\Projects\materiais-cursor-curso-gratuito
Esse material documenta a metodologia/convenções que uso como padrão em projetos com
Next.js + Supabase. Adote as convenções de lá (estrutura de pastas, padrão de nomes,
práticas de segurança, uso de Server Components vs Client Components, etc.) sempre
que estiverem claras. Onde houver lacuna, use as boas práticas padrão do ecossistema
Next.js App Router + Supabase (Server Actions para mutações, Row Level Security no
Postgres, variáveis de ambiente para chaves do Supabase, nunca expor a service_role
key no client).

TAREFAS DESTA ETAPA:
1. Leia os materiais da pasta indicada, o design system de referência e as logos.
2. Rode `npx create-next-app@latest` (TypeScript + Tailwind + App Router) dentro de
   C:\Users\Administrator\Projects\piaui\site.
3. Configure o projeto Supabase (crie o projeto se ainda não existir, configure
   variáveis de ambiente .env.local com as chaves — deixe um .env.example
   documentado, nunca commitar a .env.local real).
4. Modele e crie as tabelas descritas acima no Supabase (via SQL ou painel), com
   Row Level Security habilitado desde o início: leitura pública dos listings com
   status "disponivel" (e "reservada", se decidirmos exibi-los também) liberada;
   escrita (insert/update/delete) restrita a usuários autenticados como admin.
5. Crie docs/PLANO-DO-PROJETO.md resumindo: stack, modelo de dados escolhido (com
   justificativa), estrutura de páginas do site, e checklist das próximas etapas.
6. Crie docs/security.md cobrindo, no mínimo:
   - Row Level Security (RLS) do Supabase: políticas exatas de leitura e escrita
     por tabela.
   - Nunca expor a service_role key do Supabase no client — apenas em Server
     Actions/rotas server-side.
   - Autenticação do admin via Supabase Auth, com sessão expirando e proteção de
     todas as rotas /admin no middleware do Next.js.
   - Validação de todo input (usar Zod ou similar) tanto no client quanto,
     obrigatoriamente, no server, antes de qualquer escrita no banco.
   - Validação estrita de upload de imagem (tipo MIME real, tamanho máximo) antes
     de enviar ao Supabase Storage.
   - Rate limiting básico nas rotas sensíveis (login, formulário de contato).
   - Cabeçalhos de segurança (CSP, X-Frame-Options, X-Content-Type-Options,
     Referrer-Policy) via next.config.js.
   - HTTPS obrigatório (padrão automático na Vercel — apenas documentar).
   - Nunca expor stack trace/erros internos do Next.js/Supabase em produção.
   - Checklist final "antes de subir para produção".
   Se o material da pasta materiais-cursor-curso-gratuito tiver diretrizes
   específicas de segurança para Next.js/Supabase, priorize-as e cite a origem.

Não escreva páginas/UI ainda. Ao final, me apresente PLANO-DO-PROJETO.md,
security.md e o modelo de dados para eu revisar antes de seguirmos.
```

---

## PARTE 1 — Design System do projeto (paleta, tipografia, componentes)

```
Vamos criar o design system deste projeto, usando a mesma metodologia de tokens que
você identificou na Parte 0 — mas com identidade visual NOVA e própria, nada de
paleta do café.

Direção de design:
- Público leigo, rural/agro, comprando tanto máquina quanto fazenda/sítio — precisa
  de clareza total e hierarquia visual óbvia.
- Tom: "simples mas sofisticado, sem ser grosseiro". Nada de excesso de sombra,
  gradiente ou animação chamativa. Paleta enxuta: 1 cor neutra escura de texto, 1 cor
  de fundo clara, 1 cor de destaque (derivada da logo) para os CTAs de WhatsApp, e no
  máximo 2 tons neutros de apoio.
- Extraia a cor de destaque e elementos gráficos das logos em
  C:\Users\Administrator\Projects\piaui\logo.
- Evite o cliché de fundo bege-creme com acento terracota — a menos que a própria
  logo já use algo nessa linha. Julgue pela logo e pelo segmento (agro + imóvel
  rural), não invente sem critério.
- Como o site trata de dois segmentos (máquinas e imóveis), pense em um pequeno
  recurso visual que diferencie os dois tipos de card/listagem sem quebrar a
  identidade única do site (ex.: um ícone diferente por tipo, uma tag de cor
  diferenciada — sutil, não duas identidades visuais separadas).

Implemente com Tailwind: configure os tokens (cor, tipografia, espaçamento, raio,
sombra, easing de transição) em tailwind.config.ts usando o padrão de nomenclatura
identificado no design-tokens.css de referência, mas com os valores novos deste
projeto.

Crie:
1. tailwind.config.ts com os tokens do tema.
2. app/globals.css com o reset/tipografia base (h1-h6, parágrafo, links) usando as
   classes utilitárias do Tailwind + camadas @layer base.
3. components/ui/ — Button (variantes "primary" para CTA de WhatsApp e "secondary"),
   Card (variante para máquina e variante para imóvel, reaproveitando a mesma base),
   Tag/Badge (para categoria e para status disponível/reservada/vendida — cada
   status com uma cor de indicação diferente, mas discreta), FilterBar.
4. Uma rota /design-system (página Next.js normal, não precisa ser bonita para o
   público final, é só para revisão interna) mostrando cores, tipografia, botões,
   os dois tipos de card e as tags de status, para eu revisar e aprovar.

O botão de WhatsApp deve estar centralizado em uma função utilitária única (ex.:
lib/whatsapp.ts) que recebe o tipo e nome do item e monta a URL wa.me com mensagem
pré-preenchida e o número (00) 00000-0000 — assim há um único lugar para manter
essa lógica.

Me mostre a rota /design-system para eu aprovar antes de seguirmos para as páginas
reais do site.
```

---

## PARTE 2 — Homepage + Catálogo (máquinas e imóveis) com filtros

```
Design aprovado, vamos construir a Home e as páginas de Catálogo, usando os tokens e
componentes já criados. Use Server Components para tudo que for busca de dados no
Supabase (listagem, filtros), e Client Components só onde houver interatividade
real (ex.: painel de filtros no mobile, carrossel de fotos).

HOME (app/page.tsx):
- Header fixo: logo (pasta piaui/logo), menu (Início, Máquinas, Fazendas & Sítios,
  Sobre, Contato) e botão de destaque "Falar no WhatsApp".
- Hero com headline forte (placeholder de texto marcado com TODO — o texto
  institucional definitivo ainda vai chegar do cliente).
- Duas seções de destaque: "Máquinas em destaque" e "Fazendas & Sítios em destaque"
  (cada uma puxando os listings com destaque=true e status=disponivel do respectivo
  tipo).
- Seção "Sobre" resumida (placeholder), mencionando o CRECI 0000/UF — Demonstração.
- Rodapé com contato, WhatsApp, Instagram (@catalogorural.demo), CRECI 0000/UF — Demonstração visível
  (exigência legal para anúncio de imóvel).

CATÁLOGO DE MÁQUINAS (app/maquinas/page.tsx):
- Filtros: categoria, marca, condição/status, faixa de ano — vindos das tabelas de
  categorias/marcas cadastráveis pelo admin.
- Grid de cards: foto principal, nome/modelo, ano, tag de status, botão "Ver
  detalhes" + botão direto de WhatsApp.

CATÁLOGO DE FAZENDAS & SÍTIOS (app/fazendas-sitios/page.tsx):
- Filtros adequados a imóvel rural: tipo de imóvel (fazenda/sítio/chácara), faixa de
  área (hectares), região/cidade, status.
- Grid de cards: foto principal, título do imóvel, área em hectares, região, tag de
  status, botão "Ver detalhes" + WhatsApp.

Ambas as listagens:
- Paginação simples (evite infinite scroll).
- Em mobile, os filtros colapsam em um drawer/painel.
- Populei com alguns registros de exemplo direto no Supabase (seed), 5-6 máquinas e
  4-5 imóveis fictícios, só para o layout ficar navegável — o CRUD real será feito
  no admin, na Parte 4.
- Mobile-first (a maior parte do tráfego de Ads/Instagram vem de celular).

Rode o projeto localmente e confirme que Home, Catálogo de Máquinas e Catálogo de
Fazendas & Sítios estão funcionando, puxando dados reais do Supabase.
```

---

## PARTE 3 — Páginas de item (máquina e imóvel)

```
Crie as páginas de detalhe individual, com URL amigável para SEO:
- /maquinas/[slug] — página de uma máquina.
- /fazendas-sitios/[slug] — página de um imóvel rural.

Ambas compartilham a mesma estrutura visual (reaproveite componentes), mudando os
campos exibidos:

PÁGINA DE MÁQUINA:
- Galeria de fotos (várias, com miniaturas/carrossel leve, sem biblioteca pesada).
- Nome, marca, modelo, ano, tag de status, preço (se null, mostrar "Consulte o
  valor").
- Descrição livre.
- Tabela de especificações técnicas (ex.: horas de uso, potência, tração — campos
  flexíveis via o modelo JSONB definido na Parte 0).
- Botão grande, sticky no mobile, "Falar no WhatsApp sobre esta máquina", usando
  lib/whatsapp.ts para montar a mensagem com o nome/modelo automaticamente.
- Seção de "máquinas relacionadas" (mesma marca ou categoria).

PÁGINA DE IMÓVEL (FAZENDA/SÍTIO):
- Galeria de fotos.
- Título do imóvel, tipo (fazenda/sítio/chácara), área em hectares, região/cidade,
  tag de status, preço (ou "Consulte o valor").
- Descrição livre.
- Tabela de características (benfeitorias, água/energia, distância da cidade mais
  próxima — campos flexíveis).
- Exibição obrigatória e visível do CRECI 0000/UF — Demonstração nesta página (é exigência legal em
  anúncio de imóvel — confirme o formato exigido pelo CRECI-PI, ex.: "CRECI
  0000/UF" próximo ao nome do responsável/corretor).
- Botão grande, sticky no mobile, "Falar no WhatsApp sobre este imóvel", com
  mensagem incluindo o nome do imóvel.
- Seção de "imóveis relacionados" (mesma região ou tipo).

SEO de ambas:
- Metadata dinâmica do Next.js (generateMetadata) com title e description únicos por
  item.
- Dados estruturados schema.org: tipo Product para máquina; para imóvel, avalie
  entre schema.org Product ou RealEstateListing (pesquise qual o Google recomenda
  atualmente para este caso e justifique a escolha).

Rode e confirme as duas páginas de detalhe funcionando com os dados de exemplo da
Parte 2.
```

---

## PARTE 4 — Painel Admin (CRUD de máquinas, imóveis, categorias e marcas)

```
Crie o painel administrativo em /admin, protegido por Supabase Auth (login por
e-mail/senha, sem cadastro público — o usuário admin será criado manualmente por
nós no painel do Supabase). Proteja todas as rotas /admin no middleware do Next.js,
redirecionando para o login quem não estiver autenticado. Siga docs/security.md à
risca, especialmente RLS, validação server-side com Zod e proteção de upload.

Funcionalidades:
1. Login simples.
2. Lista de itens cadastrados (com abas ou filtro por tipo: Máquinas / Fazendas &
   Sítios), busca simples, e para cada item: editar, excluir (com confirmação),
   marcar/desmarcar como destaque, e alterar status (disponível/reservada/vendida)
   rapidamente (ex.: um seletor direto na listagem, sem precisar abrir o item
   inteiro).
3. Formulário de cadastro/edição de MÁQUINA: nome, marca (selecionável de uma lista
   cadastrada, com opção de criar marca nova ali mesmo), modelo, ano, condição,
   status, preço (opcional), descrição, especificações técnicas (campos dinâmicos
   tipo "adicionar especificação"), upload de múltiplas fotos com preview e
   reordenação (arrastar para reordenar, se for simples de implementar; senão,
   botões de mover para cima/baixo).
4. Formulário de cadastro/edição de IMÓVEL: título, tipo de imóvel (fazenda/sítio/
   chácara), área em hectares, região/cidade, status, preço (opcional), descrição,
   características (benfeitorias, água/energia, distância da cidade — campos
   dinâmicos), upload de múltiplas fotos com preview e reordenação.
5. Tela simples de gestão de Categorias e Marcas (adicionar/renomear/remover),
   usada nos formulários acima e nos filtros do catálogo público.
6. Linguagem toda em português simples, sem jargão técnico, pensada para um usuário
   leigo: labels claras, mensagens de erro específicas (“Preencha o ano da máquina”
   em vez de “campo obrigatório”), e confirmação visual clara após salvar, com link
   “ver como ficou no site”.

Requisitos de segurança (não negociáveis, seguir docs/security.md):
- Toda mutação (criar/editar/excluir) via Server Action autenticada, revalidando a
  sessão do Supabase Auth no servidor, nunca confiando em checagem só no client.
- Validação de todo input com Zod no server antes de qualquer escrita.
- Upload de imagem validado por tipo MIME real e tamanho máximo antes de enviar ao
  Supabase Storage; nomes de arquivo gerados pelo sistema, nunca o nome original.
- RLS do Supabase garantindo que só usuários autenticados como admin conseguem
  inserir/editar/excluir — teste isso tentando uma escrita sem estar logado.

Ao final, teste o fluxo completo para os dois tipos (máquina e imóvel): logar,
cadastrar um item novo com fotos, conferir que aparece no catálogo e na página de
detalhe, editar, mudar o status, marcar como destaque, e excluir. Relate o resultado.
```

---

## PARTE 5 — Landing Pages (Google Ads + Instagram) para máquinas e imóveis

```
Crie landing pages de conversão, reaproveitando o design system, com foco em duas
frentes de tráfego pago e dois segmentos de negócio — total de páginas:

1. /lp/maquinas-usadas — LP de Google Ads para quem busca "trator usado"/"máquina
   agrícola usada": headline alinhada à intenção de busca, sem menu completo (tirar
   distrações), grid de máquinas em destaque, CTA de WhatsApp repetido (topo e
   final) com mensagem já identificando interesse em máquinas.
2. /lp/fazendas-sitios — LP de Google Ads equivalente, para quem busca "fazenda à
   venda"/"sítio à venda" no Piauí: mesma lógica, grid de imóveis em destaque, CRECI
   0000/UF visível, CTA de WhatsApp voltado a imóveis.
3. /lp/instagram — LP única e mais curta para tráfego do @catalogorural.demo, mobile-first,
   podendo mostrar destaques dos dois segmentos (máquinas e imóveis) numa única
   rolagem curta: hero, prova rápida, CTA de WhatsApp.

Todas devem:
- Ser leves e rápidas (lazy loading de imagem, mínimo de JS no client) — Quality
  Score do Google Ads penaliza página lenta.
- Ter placeholders comentados e claros para: snippet do Google Tag Manager,
  configuração de conversão do Google Ads (clique no botão de WhatsApp) e Meta
  Pixel — os IDs reais virão da conta do cliente depois.
- Usar os componentes e tokens já existentes, sem inventar um visual novo.

Rode e confirme as três LPs, em mobile e desktop.
```

---

## PARTE 6 — SEO técnico, tracking e performance

```
Finalize os aspectos técnicos de SEO, tracking e performance do projeto inteiro:

1. Gere sitemap.xml dinâmico (usando a convenção do Next.js App Router,
   app/sitemap.ts), incluindo automaticamente cada listing publicado (máquina e
   imóvel), para que itens novos entrem no sitemap sem trabalho manual do cliente.
2. Crie app/robots.ts permitindo indexação do site e dos catálogos, bloqueando
   /admin de ser indexado.
3. Confirme metadata dinâmica (title/description únicos) em: home, ambos os
   catálogos, cada página de item, e as três LPs.
4. Finalize os dados estruturados schema.org definidos na Parte 3 (Product para
   máquina, e o tipo escolhido para imóvel), e adicione Organization/LocalBusiness
   na home (incluindo o CRECI como identificador, se o schema.org tiver campo
   adequado — pesquise antes de decidir onde encaixar).
5. Adicione Open Graph e Twitter Card em todas as páginas de item e LPs (importante
   porque o fluxo principal de compartilhamento é via WhatsApp/Instagram).
6. Implemente de fato os pontos de integração de Google Analytics 4, Google Tag
   Manager e Meta Pixel criados como placeholder na Parte 5 (usando variáveis de
   ambiente para os IDs, mesmo que ainda estejam vazios/fictícios neste momento) e
   configure o evento de conversão do Google Ads no clique do botão de WhatsApp.
7. Otimize imagens com o componente <Image> do Next.js (formatos modernos, lazy
   loading fora da primeira dobra).
8. Rode uma auditoria Lighthouse na Home, nos dois catálogos e em uma página de item
   de cada tipo, e relate as notas e os ajustes já aplicados.

Entregue um resumo em docs/seo-checklist.md com o que foi implementado e o que ainda
depende de mim (ex.: os IDs reais de GA4/GTM/Meta Pixel, registrar no Google Search
Console, o domínio final).
```

---

## PARTE 7 — Segurança final e preparação para deploy (Vercel + Supabase)

```
Última etapa antes do deploy. Revise o projeto inteiro contra docs/security.md e:

1. Confirme e corrija qualquer ponto do checklist de security.md ainda não
   implementado (revise o código de fato, não assuma).
2. Revise TODAS as políticas de Row Level Security no Supabase: leitura pública
   restrita a listings com status adequado, escrita restrita a admin autenticado.
   Documente as políticas finais em docs/security.md.
3. Configure os headers de segurança em next.config.js (CSP, X-Frame-Options,
   X-Content-Type-Options, Referrer-Policy) e confirme HTTPS (automático na Vercel).
4. Confirme que nenhuma chave sensível do Supabase (especialmente a service_role
   key) está exposta em código client-side — apenas em Server Actions/rotas
   server-side, lidas de variáveis de ambiente.
5. Escreva docs/deploy-vercel.md com o passo a passo: conectar o repositório
   (GitHub) à Vercel, configurar as variáveis de ambiente de produção (chaves do
   Supabase, IDs de tracking), configurar o domínio customizado na Vercel e apontar
   o DNS, e confirmar que o SSL é emitido automaticamente.
6. Escreva docs/manual-do-cliente.md — guia simples e sem jargão técnico, com
   linguagem de "clique aqui, depois clique ali", ensinando o cliente leigo a: logar
   no admin, cadastrar uma máquina, cadastrar um imóvel, editar um item, mudar o
   status (disponível/reservada/vendida), marcar como destaque, e excluir um item.

Ao final, me dê um resumo geral do projeto: o que foi entregue em cada etapa, o que
ainda está pendente de conteúdo real (textos institucionais, fotos reais de máquinas
e imóveis, IDs reais de GA4/GTM/Meta Pixel/Google Ads, domínio definitivo), e uma
lista final de verificação antes de eu considerar o site pronto para ir ao ar.
```

---

## Observações finais (não fazem parte do prompt — são para você)

- **Recomendação**: rode a Parte 0 desta v2 do zero mesmo que já tenha rodado a v1 —
  a troca de PHP/Hostgator para Next.js/Supabase/Vercel e a entrada de imóveis rurais
  no escopo mudam a base de tudo que vem depois.
- **CRECI**: vale confirmar com o próprio conselho (CRECI-PI) o texto/formato exato
  exigido em anúncios online de imóvel — pedi para o Cursor pesquisar, mas é bom você
  validar antes de publicar, já que é uma exigência legal e a penalidade é dele.
- **Pendências de conteúdo do cliente**: texto "Sobre a empresa" (falado que viria do
  ChatGPT dele), fotos reais de máquinas e imóveis, IDs reais de GA4/GTM/Meta
  Pixel/Google Ads Conversion, e confirmação de quais categorias de máquina e tipos
  de imóvel ele efetivamente trabalha.
- **Prazo e pagamento já estão definidos na proposta**: 6 a 9 semanas, 50% no início
  e 50% na entrega, proposta válida por 15 dias — vale já confirmar com ele se essa
  janela de validade ainda está de pé, dado o tempo que passou desde o envio.
