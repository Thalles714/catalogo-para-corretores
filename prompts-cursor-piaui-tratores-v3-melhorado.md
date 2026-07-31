# Prompts para o Cursor (v3) — Catálogo de Máquinas Agrícolas e Imóveis Rurais

Esta versão substitui a v2. Ela foi reorganizada para reduzir ambiguidades, evitar alterações destrutivas e exigir validação objetiva ao final de cada etapa.

## Como usar

1. Abra o projeto no Cursor pela pasta `C:\Users\Administrator\Projects\piaui`.
2. Cole primeiro o **PROMPT GLOBAL** e mantenha-o como regra da conversa.
3. Execute as partes em ordem: **0A → 0B → 1 → 2 → 3 → 4 → 5 → 6 → 7**.
4. Não avance enquanto os critérios de aceite da etapa atual não forem atendidos.
5. Faça um commit ou checkpoint antes de cada nova parte.

## Dados fixos do negócio

- Nome público provisório: **Imóveis Rurais — CRECI 0000/UF — Demonstração · Fazendas | Sítios | Máquinas Agrícolas**
- WhatsApp: **(00) 00000-0000**
- Instagram: **@catalogorural.demo**
- Segmentos: **máquinas agrícolas usadas** e **imóveis rurais**
- Stack contratada: **Next.js App Router + TypeScript + Tailwind CSS + Supabase + Vercel**

> Importante: o formato de exibição do CRECI é uma pendência de validação humana com o CRECI-PI/COFECI. Até essa confirmação, exiba apenas `CRECI 0000/UF — Demonstração` como dado fornecido pelo cliente, sem inventar nome de responsável, natureza PF/PJ ou texto jurídico.

---

# PROMPT GLOBAL — Regras obrigatórias para todas as etapas

```text
Você está trabalhando em um projeto comercial real. Antes de alterar qualquer arquivo, leia estas regras e siga-as durante toda a execução.

1. INSPEÇÃO ANTES DE ALTERAR
- Primeiro inspecione a estrutura, dependências, versões e arquivos existentes.
- Não recrie o projeto, não sobrescreva arquivos relevantes e não mude a arquitetura sem justificar.
- Se uma implementação já existir, evolua o que existe em vez de criar uma segunda solução paralela.

2. SEGURANÇA E DADOS
- Nunca escreva, exiba ou versione segredos reais.
- Nunca coloque chaves sensíveis em componentes client-side.
- Nunca use a chave service_role no navegador.
- Não considere “usuário autenticado” sinônimo de “administrador”. Toda escrita deve exigir uma autorização de admin verificável no servidor e nas políticas RLS.
- Não execute comandos destrutivos, DROP, reset de banco, exclusão em massa ou migração irreversível sem parar e explicar o impacto.

3. RECURSOS EXTERNOS
- Não afirme que criou projeto, bucket, usuário, domínio ou recurso remoto se não houver acesso autenticado para isso.
- Quando houver Supabase CLI/MCP autenticado, use migrações versionadas.
- Quando não houver acesso remoto, gere os arquivos SQL/migrações e documente exatamente o passo manual necessário.
- Para fatos legais, SEO, Next.js, Supabase, Vercel ou tracking que possam mudar, consulte apenas documentação oficial e registre a fonte e a data da consulta em docs/decisions.md.

4. DEPENDÊNCIAS
- Não instale bibliotecas por conveniência.
- Antes de adicionar uma dependência, informe: finalidade, alternativa sem dependência, impacto no bundle e manutenção.
- Use os recursos nativos do Next.js, React, navegador e Supabase sempre que forem suficientes.

5. PADRÕES DE IMPLEMENTAÇÃO
- Interface e mensagens para o cliente em português do Brasil.
- Código, nomes de arquivos, funções e banco em inglês consistente, sem misturar idiomas aleatoriamente.
- Server Components por padrão.
- Client Components apenas onde houver estado, eventos do navegador ou interação real.
- Toda mutação deve ser validada no servidor.
- Todo filtro público deve ser representável na URL por search params.
- Acessibilidade por teclado, foco visível, labels, alt text e contraste são requisitos, não acabamento opcional.

6. NÃO INVENTE RESULTADOS
- Só diga que algo funciona se você realmente executou e verificou.
- Não invente notas do Lighthouse, testes, dados do Supabase, telas ou respostas de APIs.
- Quando não puder testar algo por falta de acesso, diga “não testado” e descreva como validar.

7. VERIFICAÇÃO OBRIGATÓRIA AO FINAL DE CADA PARTE
Execute, quando aplicável:
- npm run lint
- npm run typecheck, criando o script se ainda não existir
- npm run build
- testes automatizados existentes

8. FORMATO OBRIGATÓRIO DA RESPOSTA FINAL DE CADA PARTE
Entregue exatamente estas seções:
A. Resumo do que foi feito
B. Arquivos criados e alterados
C. Decisões técnicas e justificativas
D. Comandos executados e resultados reais
E. Critérios de aceite verificados
F. Pendências, riscos e passos manuais
G. Próxima parte recomendada

Não avance sozinho para a parte seguinte.
```

---

# PARTE 0A — Auditoria, arquitetura e planejamento sem código

```text
Nesta etapa você NÃO deve criar projeto, instalar dependências, modificar código, executar SQL ou alterar recursos remotos. Faça somente auditoria e documentação.

CONTEXTO
O projeto é um site institucional com catálogo duplo:
1. Máquinas agrícolas usadas, como tratores e implementos.
2. Imóveis rurais, como fazendas, sítios e chácaras.

Objetivos:
- Catálogo público indexável pelo Google.
- Conversão para WhatsApp sem checkout.
- Landing pages para Google Ads e Instagram.
- Painel simples para um cliente leigo cadastrar, editar, publicar, reservar, vender, arquivar e destacar itens.
- Integração posterior com GTM, GA4, Google Ads e Meta Pixel.

MATERIAIS A INSPECIONAR
- C:\Users\Administrator\Projects\piaui\design-reference\design-system.html
- C:\Users\Administrator\Projects\piaui\design-reference\design-tokens.css
- C:\Users\Administrator\Projects\piaui\logo
- C:\Users\Administrator\Projects\materiais-cursor-curso-gratuito
- C:\Users\Administrator\Projects\piaui\site, caso já exista

REFERÊNCIAS DE UX, SEM COPIAR CÓDIGO OU IDENTIDADE
- https://www.popagro.com.br/produtos/maquinas-agricolas/tratores
- https://www.mfrural.com.br/busca/trator/estado/maranhao

ANÁLISES OBRIGATÓRIAS
1. Estado atual da pasta e do projeto, incluindo package.json, lockfile, versões e alterações já existentes.
2. Riscos de sobrescrever trabalho anterior.
3. Arquitetura recomendada do App Router.
4. Estratégia de Supabase Auth SSR compatível com a versão instalada do Next.js.
5. Estratégia de autorização de administrador que não libere escrita para qualquer usuário autenticado.
6. Modelo de dados relacional adequado aos filtros públicos.

MODELO DE DADOS ESPERADO
Avalie e documente um modelo com:

- listings: dados comuns.
  Campos mínimos: id, listing_type, title, slug, description, price_cents nullable, city, state, publication_status, commercial_status, is_featured, published_at, created_at, updated_at, created_by.

- publication_status separado do status comercial:
  - draft
  - published
  - archived

- commercial_status:
  - available
  - reserved
  - sold

- machine_details em relação 1:1 com listings:
  brand_id, model, year, usage_hours, power_hp, traction, condition e outros campos usados em filtros.

- rural_property_details em relação 1:1 com listings:
  property_type, area_hectares, city/region, water, energy, improvements e distância aproximada da cidade.

- listing_photos:
  listing_id, storage_path, position, is_cover, alt_text, created_at.

- categories editáveis, com indicação do tipo de listing ao qual pertencem.
- brands para máquinas.
- perfis/papéis de usuário ou claims de autorização de admin.

REGRAS DE MODELAGEM
- Campos usados em filtros, ordenação ou SEO devem ser colunas tipadas e indexáveis; não esconda tudo em JSONB.
- JSONB pode ser usado somente para especificações adicionais não essenciais aos filtros.
- Slug deve ser único e estável.
- Preço deve ser armazenado sem ponto flutuante, preferencialmente em centavos.
- Defina checks, foreign keys, índices e comportamento de exclusão.
- Defina como excluir também os arquivos do Storage sem deixar imagens órfãs.

COMPORTAMENTO PÚBLICO A ADOTAR
- Somente publication_status=published é público.
- Itens available e reserved aparecem no catálogo, com badge apropriado.
- Itens sold ficam fora da listagem principal, mas podem continuar acessíveis por URL enquanto publicados, mostrando “Vendido” e itens relacionados.
- Itens archived não são públicos.

SEGURANÇA A DOCUMENTAR
- RLS por tabela e por bucket.
- Leitura pública apenas do conteúdo publicado.
- Escrita apenas para admin, não apenas para authenticated.
- Validação server-side.
- Proteção das rotas /admin com checagem otimista na camada de Proxy/roteamento quando aplicável e checagem segura próxima ao banco.
- Estratégia para upload seguro de JPEG, PNG e WebP, limite de tamanho, magic bytes, nome UUID e políticas do Storage.
- Nenhuma dependência em service_role no client.

CRECI
Não tente concluir sozinho qual é a redação jurídica obrigatória. Registre como pendência humana:
“Confirmar com CRECI-PI/COFECI o formato correto, o nome do responsável e se o registro é PF ou PJ.”
Até a confirmação, use somente “CRECI 0000/UF — Demonstração”.

ENTREGÁVEIS
Crie somente documentos, sem código de aplicação:
- docs/PROJECT-PLAN.md
- docs/ARCHITECTURE.md
- docs/DATA-MODEL.md
- docs/SECURITY-PLAN.md
- docs/CONTENT-PENDING.md
- docs/decisions.md

Inclua diagramas em Mermaid quando ajudarem.

CRITÉRIOS DE ACEITE
- Nenhum código, dependência, banco ou recurso remoto foi alterado.
- O modelo separa publicação de status comercial.
- A autorização de admin está definida de forma explícita.
- Todas as pendências externas estão listadas.
```

---

# PARTE 0B — Inicialização, versões, Supabase e base segura

```text
A arquitetura da Parte 0A foi aprovada. Agora implemente apenas a base técnica, sem criar páginas públicas completas.

1. PROJETO NEXT.JS
- Inspecione primeiro se C:\Users\Administrator\Projects\piaui\site já contém um projeto.
- Se já existir, não execute create-next-app por cima. Preserve e adapte.
- Se estiver vazio, inicialize um projeto Next.js App Router com TypeScript, ESLint, Tailwind e npm.
- Registre em docs/ENVIRONMENT.md as versões exatas de Node, npm, Next.js, React, Tailwind e Supabase usadas.
- Garanta Node compatível com a versão instalada e adicione engines no package.json e um arquivo .nvmrc quando fizer sentido.
- Mantenha package-lock.json versionado.

2. TAILWIND
- Detecte a versão realmente instalada.
- Se for Tailwind v4, use a configuração CSS-first oficial, com @import "tailwindcss" e tokens via CSS/@theme; não invente tailwind.config.ts sem necessidade.
- Se o projeto existente estiver em Tailwind v3, preserve a configuração v3 e documente a decisão.

3. SUPABASE
- Configure os clientes browser e server seguindo o fluxo SSR oficial atual do Supabase.
- Crie .env.example sem valores reais.
- Não crie nem afirme ter criado um projeto remoto sem credenciais/MCP/CLI autenticado.
- Crie migrações versionadas em supabase/migrations e um seed apenas para ambiente local/dev.
- Se o remoto estiver acessível, aplique as migrações e relate o resultado. Caso contrário, entregue o comando/passo manual.

4. BANCO
Implemente o modelo aprovado na Parte 0A com:
- enums ou checks controlados;
- constraints;
- índices para slug, publicação, tipo, status, destaque, cidade, marca, ano e área;
- updated_at automatizado;
- relacionamentos 1:1 das tabelas de detalhes;
- tabela de fotos com posição única por listing;
- categorias e marcas editáveis;
- mecanismo explícito de admin.

5. AUTORIZAÇÃO
- Não use uma política genérica “authenticated pode escrever”.
- Implemente RBAC com claims ou tabela de papéis e função segura, conforme a documentação oficial do Supabase.
- As políticas devem verificar admin em insert, update e delete.
- A proteção da interface /admin não substitui RLS.

6. STORAGE
- Crie a migração/política do bucket de imagens.
- Leitura pública somente para imagens vinculadas a listings publicados, ou documente de forma clara a alternativa adotada.
- Upload, atualização e remoção somente por admin.
- Caminho de arquivo gerado pelo sistema, sem usar o nome original do usuário.

7. ESTRUTURA BASE
Crie somente a estrutura necessária:
- app/(public)
- app/admin
- app/login
- components/ui
- components/listings
- lib/supabase
- lib/auth
- lib/validation
- lib/whatsapp.ts
- types
- supabase/migrations
- docs

Não desenvolva ainda Home, catálogos ou CRUD completo.

8. SCRIPTS E QUALIDADE
Garanta scripts:
- dev
- lint
- typecheck
- build

CRITÉRIOS DE ACEITE
- Build, lint e typecheck passam.
- Migrações podem ser reproduzidas do zero.
- Usuário anônimo não consegue escrever.
- Usuário autenticado sem papel admin não consegue escrever.
- Admin consegue escrever conforme as políticas.
- Nenhuma chave real foi versionada.
```

---

# PARTE 1 — Design system e componentes básicos

```text
Crie a identidade visual do projeto sem copiar a paleta do material de café. Use apenas a metodologia de tokens identificada nos arquivos de referência.

DIREÇÃO
- Público majoritariamente leigo e mobile.
- Aparência simples, confiável e sofisticada.
- Hierarquia visual óbvia.
- Evitar aparência de template agro genérico.
- Evitar excesso de gradientes, sombras, bordas, animações e textura rural clichê.
- Derivar a cor principal das logos reais em C:\Users\Administrator\Projects\piaui\logo.
- Máquinas e imóveis devem ser diferenciados de forma sutil por ícone, label ou token secundário, mantendo uma única marca.

TOKENS
Defina e documente:
- cores semânticas;
- tipografia fluida;
- espaçamento;
- largura de conteúdo;
- radius;
- sombras discretas;
- motion/easing;
- estados hover, focus, disabled, loading, success, warning e danger.

Compatibilidade com Tailwind:
- Tailwind v4: use CSS-first/@theme e variáveis CSS.
- Tailwind v3: use theme.extend no arquivo de configuração existente.

COMPONENTES
Crie componentes reutilizáveis e acessíveis:
- Button: primary, secondary, ghost e danger.
- WhatsAppButton usando exclusivamente lib/whatsapp.ts.
- Card base com variantes machine e rural-property.
- StatusBadge para available, reserved e sold.
- CategoryBadge.
- Input, Textarea, Select, Checkbox e FieldError.
- FilterBar.
- EmptyState, LoadingState e ErrorState.
- Dialog de confirmação acessível.

WHATSAPP
lib/whatsapp.ts deve:
- normalizar o número para wa.me;
- aceitar listing id/slug, tipo e título;
- gerar mensagem pré-preenchida com URL do item quando disponível;
- permitir mensagem genérica para Home e LPs;
- não duplicar lógica em componentes.

ROTA DE REVISÃO
Crie /design-system como página interna de demonstração:
- noindex;
- cores;
- tipografia;
- componentes;
- cards dos dois segmentos;
- estados dos formulários;
- versões mobile e desktop.

ACESSIBILIDADE E RESPONSIVIDADE
Valide pelo menos em 320, 375, 768 e 1440 px.
- foco visível;
- navegação por teclado;
- alvos de toque com tamanho adequado;
- contraste AA para textos essenciais;
- suporte a prefers-reduced-motion.

CRITÉRIOS DE ACEITE
- O design usa tokens, não valores arbitrários repetidos.
- Nenhum componente duplica a função de WhatsApp.
- /design-system está noindex.
- Não há overflow horizontal nas larguras testadas.
- Lint, typecheck e build passam.
```

---

# PARTE 2 — Home e catálogos públicos

```text
Implemente a Home e os dois catálogos usando os componentes aprovados.

ARQUITETURA DE DADOS
- Faça consultas no servidor.
- Use Client Components somente para interações reais.
- Represente filtros, paginação e ordenação em search params.
- Não faça busca de todo o banco para filtrar no navegador.
- Use consultas e índices compatíveis com os filtros.

HOME
- Header responsivo com logo, Início, Máquinas, Fazendas & Sítios, Sobre e Contato.
- CTA “Falar no WhatsApp”.
- Hero com copy provisória claramente marcada em docs/CONTENT-PENDING.md, sem lorem ipsum.
- Bloco de escolha rápida entre Máquinas e Fazendas & Sítios.
- Máquinas em destaque.
- Imóveis em destaque.
- Explicação simples do processo de atendimento.
- Sobre resumido.
- Contato e rodapé com Instagram, WhatsApp e “CRECI 0000/UF — Demonstração”.

CATÁLOGO /maquinas
Filtros:
- categoria;
- marca;
- status comercial;
- faixa de ano;
- cidade/região quando disponível;
- ordenação por mais recentes, menor preço e maior preço.

Cards:
- imagem de capa;
- título;
- marca/modelo;
- ano;
- cidade;
- preço ou “Consulte o valor”;
- status;
- detalhes e WhatsApp.

CATÁLOGO /fazendas-sitios
Filtros:
- tipo de imóvel;
- faixa de área;
- cidade/região;
- status comercial;
- faixa de preço quando aplicável;
- ordenação.

Cards:
- imagem de capa;
- título;
- área em hectares;
- cidade/região;
- preço ou “Consulte o valor”;
- status;
- “CRECI 0000/UF — Demonstração” em posição discreta e legível;
- detalhes e WhatsApp.

REGRAS
- available e reserved aparecem por padrão.
- sold não aparece na listagem principal por padrão.
- archived e draft nunca aparecem publicamente.
- Paginação tradicional; não use infinite scroll.
- Drawer acessível para filtros no mobile.
- Estado vazio deve explicar como remover filtros.
- Preserve search params ao paginar.
- Use next/image com sizes corretos e dimensões estáveis.

DADOS DE DEMONSTRAÇÃO
- Seeds fictícios somente em ambiente local/dev.
- Nunca insira dados fictícios no banco de produção.
- Identifique os registros de demonstração de forma removível.

CRITÉRIOS DE ACEITE
- Consultas retornam apenas listings publicados.
- Filtros podem ser compartilhados por URL.
- Paginação não perde filtros.
- Home e catálogos funcionam sem JavaScript para leitura básica.
- Há loading, erro e estado vazio.
- Não há dados fictícios em produção.
- Lint, typecheck e build passam.
```

---

# PARTE 3 — Páginas de detalhe, SEO e compartilhamento

```text
Crie as páginas:
- /maquinas/[slug]
- /fazendas-sitios/[slug]

REGRAS COMUNS
- Consultar no servidor por slug.
- Retornar 404 para listing inexistente, draft ou archived.
- Reaproveitar uma estrutura de detalhe compartilhada sem esconder diferenças dos segmentos.
- Galeria leve, acessível, com miniaturas e imagem principal.
- Alt text editável vindo do banco e fallback descritivo seguro.
- URL canônica.
- Breadcrumbs visuais e BreadcrumbList em JSON-LD.
- CTA sticky no mobile sem cobrir conteúdo ou controles.
- Evento de clique do WhatsApp centralizado em uma função de tracking, sem adicionar scripts de analytics ainda.

MÁQUINA
- título, marca, modelo, ano, cidade, status e preço;
- descrição;
- especificações técnicas tipadas;
- fotos;
- CTA específico;
- máquinas relacionadas por categoria/marca, excluindo o próprio item.

IMÓVEL RURAL
- título, tipo, área, cidade/região, status e preço;
- descrição;
- características e benfeitorias;
- fotos;
- CTA específico;
- “CRECI 0000/UF — Demonstração” visível;
- imóveis relacionados por tipo/região, excluindo o próprio item.

ITEM VENDIDO
- Manter a página acessível quando publication_status=published.
- Mostrar badge e aviso claro “Vendido”.
- Não exibir linguagem que sugira disponibilidade.
- Priorizar itens relacionados disponíveis.

METADATA
Use generateMetadata com:
- title único;
- description útil e não duplicada;
- canonical;
- Open Graph;
- Twitter Card;
- imagem de capa ou fallback oficial.

DADOS ESTRUTURADOS
- Máquina: Product + Offer quando houver dados válidos; não inventar preço, moeda, disponibilidade, review ou identificador.
- Imóvel: usar tipos semânticos existentes no schema.org, como RealEstateListing combinado com Offer e o tipo de Place/Residence aplicável.
- Não prometer rich result para imóveis se o Google não documentar suporte específico.
- Validar JSON-LD e registrar o resultado em docs/SEO.md.

CRITÉRIOS DE ACEITE
- Metadata é diferente por item.
- Draft/archived retornam 404 publicamente.
- CTA identifica corretamente o listing.
- Sold não aparece como disponível.
- Dados estruturados contêm apenas dados visíveis na página.
- Galeria funciona por teclado e em mobile.
- Lint, typecheck e build passam.
```

---

# PARTE 4 — Painel administrativo e CRUD completo

```text
Crie o painel em /admin para um usuário leigo, com login por e-mail e senha e sem cadastro público.

AUTENTICAÇÃO E AUTORIZAÇÃO
- Use a integração SSR oficial atual do Supabase.
- Na versão atual do Next.js, use Proxy quando aplicável apenas para checagem otimista/redirecionamento.
- Faça a autorização segura novamente no Data Access Layer/Server Action e deixe RLS como última barreira.
- Usuário autenticado sem papel admin não pode acessar dados administrativos nem executar mutações.
- Não confie em campos enviados pelo client para definir owner, admin, status ou storage path.

TELAS
1. Login com mensagens simples e sem revelar se um e-mail existe.
2. Dashboard com contagem por tipo e status.
3. Lista com busca, filtros e abas Máquinas / Fazendas & Sítios.
4. Cadastro e edição de máquina.
5. Cadastro e edição de imóvel.
6. Gestão de categorias.
7. Gestão de marcas.

AÇÕES RÁPIDAS
- publicar/despublicar;
- alterar available/reserved/sold;
- destacar/remover destaque;
- editar;
- visualizar no site;
- arquivar;
- excluir definitivamente somente com confirmação reforçada.

FORMULÁRIOS
- React Server Actions ou Route Handlers conforme a necessidade real.
- Schema Zod compartilhado, com validação obrigatória no servidor.
- Erros por campo em português claro.
- Slug sugerido automaticamente, mas validado e único no servidor.
- Preço opcional armazenado em centavos.
- Campos numéricos com limites plausíveis e mensagens específicas.
- Não permitir salvar um detalhe de máquina em listing de imóvel ou vice-versa.

UPLOAD
- JPEG, PNG e WebP.
- Limite de tamanho documentado.
- Validar MIME informado e assinatura/magic bytes no servidor.
- Gerar UUID para o nome.
- Preview antes de salvar.
- Definir imagem de capa.
- Reordenar com botões acessíveis; drag and drop pode ser adicional, não obrigatório.
- Ao substituir ou excluir uma imagem, remover também o arquivo do Storage de forma segura.
- Ao excluir listing, evitar arquivos órfãos.

EXPERIÊNCIA DO CLIENTE
- Confirmação clara após salvar.
- Link “Ver como ficou no site”.
- Aviso de alterações não salvas.
- Estados loading e disabled para impedir envio duplo.
- Não usar jargões como slug, JSON, RLS ou bucket na interface.

TESTES OBRIGATÓRIOS
Execute e relate resultados reais para:
- anônimo tentando acessar /admin;
- autenticado sem admin;
- admin;
- criar, editar, publicar, reservar, vender, arquivar e excluir máquina;
- mesmo fluxo para imóvel;
- upload inválido;
- slug duplicado;
- tentativa de escrita direta sem permissão;
- exclusão e limpeza das fotos.

CRITÉRIOS DE ACEITE
- Proxy/redirecionamento não é a única defesa.
- RLS bloqueia usuário comum.
- Toda mutação valida sessão, papel e payload no servidor.
- CRUD completo funciona para os dois tipos.
- Não ficam arquivos órfãos nos testes realizados.
- Lint, typecheck e build passam.
```

---

# PARTE 5 — Landing pages de conversão

```text
Crie três landing pages usando o mesmo design system:

1. /lp/maquinas-usadas
- intenção: trator usado e máquina agrícola usada;
- headline alinhada à busca;
- seleção de máquinas disponíveis;
- benefícios do atendimento;
- CTA no topo e no final;
- navegação reduzida.

2. /lp/fazendas-sitios
- intenção: fazenda, sítio ou imóvel rural à venda no Piauí;
- seleção de imóveis disponíveis;
- “CRECI 0000/UF — Demonstração” visível;
- CTA no topo e no final;
- navegação reduzida.

3. /lp/instagram
- mobile-first e curta;
- apresentação dos dois segmentos;
- destaques recentes;
- Instagram @catalogorural.demo;
- CTA de WhatsApp.

REGRAS DE CONVERSÃO
- Não inventar depoimentos, números, certificações, anos de mercado, clientes atendidos ou garantias.
- Não usar contadores falsos ou urgência artificial.
- Mensagem do WhatsApp deve indicar a origem da LP.
- Capturar UTMs no evento de tracking sem inserir dados pessoais na URL ou no analytics.
- Não criar formulário se o escopo continua sendo WhatsApp.

PERFORMANCE
- Priorizar conteúdo e imagem principal corretamente.
- Lazy load fora da primeira dobra.
- Evitar carrosséis automáticos e bibliotecas pesadas.
- Reservar dimensões de imagem para reduzir layout shift.
- Mínimo de JavaScript no client.

TRACKING NESTA ETAPA
- Crie somente a camada de eventos/dataLayer e a documentação dos eventos.
- Não injete IDs falsos.
- Não carregue GA4, Google Ads e Meta diretamente em paralelo sem definir a arquitetura da Parte 6.

EVENTOS PADRÃO
- whatsapp_click
- listing_view
- filter_apply
- lp_view

Inclua parâmetros não sensíveis:
- listing_id quando houver;
- listing_type;
- listing_slug;
- page_path;
- cta_location;
- traffic_source/utm_source quando disponível.

CRITÉRIOS DE ACEITE
- Cada LP tem uma intenção clara e CTA específico.
- Nenhuma prova social foi inventada.
- Eventos são disparados uma única vez por interação.
- As páginas funcionam em 320, 375, 768 e 1440 px.
- Lint, typecheck e build passam.
```

---

# PARTE 6 — SEO técnico, tracking e performance

```text
Finalize SEO, tracking e performance do site.

1. SEO TÉCNICO
- app/sitemap.ts dinâmico com Home, catálogos, LPs e todos os listings publicados.
- app/robots.ts bloqueando rastreamento de /admin e /login, sem tratar robots.txt como segurança.
- canonical em todas as páginas indexáveis.
- metadata única e coerente.
- Open Graph e Twitter Card.
- BreadcrumbList nas páginas internas.
- Organization ou RealEstateAgent na Home apenas com dados reais confirmados.
- Não inventar endereço, CNPJ, horário, avaliação ou área de atendimento.

2. DADOS ESTRUTURADOS
- Validar Product das máquinas conforme documentação oficial do Google.
- Manter RealEstateListing/Offer para semântica dos imóveis sem prometer recurso enriquecido não suportado.
- Validar com ferramentas oficiais e documentar erros/avisos reais.

3. ARQUITETURA DE TRACKING
Use o Google Tag Manager como ponto único de injeção sempre que possível:
- O código da aplicação carrega apenas o container GTM por NEXT_PUBLIC_GTM_ID.
- A aplicação envia eventos padronizados para dataLayer.
- GA4, Google Ads Conversion e Meta Pixel são configurados no GTM pelo painel.
- Não carregar as mesmas tags também diretamente no código, evitando duplicidade.
- Se houver necessidade de integração direta, ela deve ser mutuamente exclusiva e documentada.
- Quando o ID estiver vazio, não renderizar script quebrado.

4. PRIVACIDADE
- Crie docs/PRIVACY-TRACKING.md explicando cookies/eventos e o que precisa de validação jurídica do cliente.
- Não declare conformidade integral com LGPD sem revisão humana.
- Prepare uma estratégia de consentimento compatível com a política aprovada pelo cliente antes da ativação das tags de marketing.

5. PERFORMANCE
- next/image com sizes corretos.
- Evitar imagens originais excessivamente grandes.
- Fontes otimizadas pelo Next.js.
- Sem dependências client-side desnecessárias.
- Não carregar scripts de tracking quando IDs não estiverem configurados.

6. AUDITORIA
Rode Lighthouse ou ferramenta equivalente nas rotas:
- /
- /maquinas
- /fazendas-sitios
- uma máquina
- um imóvel
- as três LPs

Não invente notas. Informe ambiente, modo de execução e limitações.
Corrija regressões claras de performance, acessibilidade, SEO e boas práticas.

ENTREGÁVEIS
- docs/SEO.md
- docs/TRACKING.md
- docs/PRIVACY-TRACKING.md
- docs/PERFORMANCE.md
- tabela de eventos e parâmetros
- lista do que depende dos IDs reais e do painel GTM

CRITÉRIOS DE ACEITE
- Sitemap contém somente URLs públicas/canônicas.
- Admin/login não aparecem no sitemap.
- Eventos não são duplicados.
- Ausência de IDs não gera erro.
- JSON-LD é válido e usa dados visíveis.
- Notas de auditoria são reais e reproduzíveis.
- Lint, typecheck e build passam.
```

---

# PARTE 7 — Segurança final, QA, deploy e entrega ao cliente

```text
Faça a revisão final do projeto inteiro. Não trate documentação antiga como prova: inspecione o código e as políticas reais.

1. SEGURANÇA
- Revisar todas as RLS policies de tabelas e Storage.
- Confirmar que authenticated sem admin não escreve.
- Confirmar que service_role não aparece no client, bundle ou repositório.
- Revisar validação de Server Actions e Route Handlers.
- Revisar prevenção de IDOR: ações por id devem confirmar autorização e tipo do recurso.
- Revisar mensagens de erro para não expor stack trace, SQL ou dados internos.
- Revisar upload, exclusão de arquivos e nomes de caminho.
- Revisar dependências e vulnerabilidades, sem aplicar atualização quebradora automaticamente.

2. HEADERS E CSP
- Implemente headers adequados à versão atual do Next.js.
- Inclua X-Content-Type-Options, Referrer-Policy, Permissions-Policy e proteção contra framing.
- Para CSP, considere Supabase, Vercel, imagens e GTM.
- Não aplique uma CSP copiada que quebre login, imagens ou tracking.
- Quando necessário, comece em Report-Only, teste e documente a política final.

3. QA FUNCIONAL
Teste em mobile e desktop:
- navegação;
- filtros e paginação;
- links compartilháveis;
- WhatsApp com item correto;
- item reserved e sold;
- 404;
- login e logout;
- CRUD;
- upload;
- categorias e marcas;
- rotas sem dados;
- estados de erro.

4. QUALIDADE
Execute e registre:
- npm run lint
- npm run typecheck
- npm run build
- testes automatizados
- auditoria de segredos no repositório
- migrações em ambiente limpo, quando possível

5. DEPLOY
Crie docs/DEPLOY-VERCEL.md com:
- conexão GitHub/Vercel;
- variáveis de ambiente separadas por preview e production;
- configuração do Supabase;
- aplicação de migrações;
- domínio e DNS;
- SSL;
- URLs permitidas de autenticação;
- configuração do GTM;
- verificação pós-deploy;
- rollback para deploy anterior.

6. MANUAL DO CLIENTE
Crie docs/CLIENT-MANUAL.md, sem jargão, ensinando:
- entrar e sair;
- cadastrar máquina;
- cadastrar imóvel;
- adicionar, ordenar e remover fotos;
- salvar como rascunho;
- publicar;
- reservar;
- marcar vendido;
- destacar;
- arquivar;
- excluir;
- abrir o item no site.

7. PENDÊNCIAS FINAIS
Liste claramente:
- textos institucionais reais;
- fotos reais;
- nome oficial da empresa/corretor;
- validação CRECI PF/PJ e formato de publicidade;
- domínio final;
- IDs e configuração de GTM/GA4/Ads/Meta;
- política de privacidade/consentimento aprovada;
- criação do usuário admin;
- dados de contato adicionais.

8. RELATÓRIO FINAL
Crie docs/FINAL-ACCEPTANCE.md com uma matriz:
- requisito;
- status: aprovado, parcial, pendente ou não testado;
- evidência;
- responsável pela pendência;
- ação necessária antes de produção.

CRITÉRIOS DE ACEITE
- Nenhuma pendência é escondida.
- Não existem segredos versionados.
- RLS foi testada para anônimo, usuário comum e admin.
- Build de produção passa.
- Manual do cliente corresponde à interface real.
- Deploy e rollback estão documentados.
```

---

# Checklist antes de começar

- [ ] Confirmar se a pasta `site` está vazia ou já contém implementação.
- [ ] Fazer backup/commit da versão atual.
- [ ] Confirmar acesso ao Supabase ou decidir trabalhar apenas com migrações locais.
- [ ] Confirmar se `CRECI 0000/UF — Demonstração` pertence a pessoa física ou jurídica e qual nome deve acompanhá-lo.
- [ ] Reunir logos em boa resolução.
- [ ] Solicitar textos institucionais e fotos reais.
- [ ] Confirmar domínio final.
- [ ] Confirmar conta GitHub/Vercel do projeto.
- [ ] Confirmar quem será o administrador inicial.
- [ ] Confirmar estratégia de tracking e consentimento antes de ativar marketing.
