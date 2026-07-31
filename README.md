![Uploading {564A24A5-2F2F-4072-A819-000BFCA20CD6}.png…]()
# Catálogo Rural

Aplicação web para publicação e gerenciamento de imóveis rurais, máquinas e equipamentos agrícolas.

O projeto reúne um catálogo público responsivo, busca e filtros, páginas de detalhes, gerenciamento de anúncios e controle de mídia por meio de um painel administrativo.

**Demonstração:** [piaui-catalogo.vercel.app](https://piaui-catalogo.vercel.app/)

> Este repositório utiliza informações fictícias e placeholders. Contatos, registros, anúncios e valores são apenas demonstrativos.

## Visão geral

A aplicação foi construída para atender dois fluxos principais:

- visitantes pesquisam imóveis e máquinas pelo catálogo público;
- administradores gerenciam anúncios, imagens e conteúdos exibidos no site.

A interface pública foi desenvolvida com foco em navegação simples, responsividade e acesso rápido às informações mais importantes de cada anúncio.

## Funcionalidades

- Catálogo de imóveis rurais, máquinas e equipamentos;
- Busca e filtros por categoria e características;
- Páginas individuais para os anúncios;
- Listagens em destaque na página inicial;
- Hero e conteúdos administráveis;
- Painel administrativo protegido por autenticação;
- Cadastro, edição e exclusão de anúncios;
- Upload e gerenciamento de imagens;
- Controle de publicação dos anúncios;
- Navegação responsiva para desktop e dispositivos móveis;
- Metadados, sitemap e robots para SEO;
- Validações de dados e regras de acesso no banco;
- Modo demonstrativo que bloqueia contatos reais.

## Tecnologias

### Aplicação

- Next.js;
- React;
- TypeScript;
- Tailwind CSS;
- Supabase SSR;
- ESLint.

### Backend e infraestrutura

- Supabase Auth;
- PostgreSQL;
- Supabase Storage;
- Row Level Security;
- Vercel.

## Evolução técnica

O projeto começou como uma aplicação PHP preparada para hospedagem compartilhada na HostGator.

Essa primeira versão está preservada em [`legacy/php-hostgator`](./legacy/php-hostgator) como registro da evolução do sistema.

Durante o desenvolvimento, a aplicação principal foi migrada para uma arquitetura baseada em Next.js, TypeScript e Supabase. A mudança permitiu separar melhor as responsabilidades, melhorar a manutenção do código e simplificar recursos como autenticação, armazenamento de imagens, banco de dados, deploy e evolução do painel administrativo.

O legado não faz parte da aplicação publicada e não recebe novas funcionalidades.

## Estrutura do repositório

```text
.
├── site/                       # Aplicação principal
│   ├── src/app/                # Rotas públicas, autenticação e administração
│   ├── src/components/         # Componentes da interface
│   ├── src/data/               # Conteúdos e configurações
│   ├── src/lib/                # Serviços, consultas e regras auxiliares
│   ├── scripts/                # Validações e rotinas do projeto
│   └── supabase/               # Migrations, seeds e testes do banco
├── legacy/php-hostgator/       # Primeira versão do sistema
├── docs/                       # Decisões e documentação técnica
└── logo/                       # Arquivos da identidade visual
```

## Executando localmente

### Pré-requisitos

- Node.js 20 ou superior;
- npm;
- projeto Supabase configurado.

### Instalação

```bash
git clone https://github.com/Thalles714/catalogo-para-corretores.git
cd catalogo-para-corretores/site
npm install
```

Copie o arquivo de exemplo das variáveis de ambiente:

```bash
cp .env.example .env.local
```

Preencha as variáveis necessárias e inicie o ambiente de desenvolvimento:

```bash
npm run dev
```

A aplicação ficará disponível em:

```text
http://localhost:3000
```

## Qualidade e validação

O projeto possui scripts para validação da interface pública, autenticação, filtros, painel administrativo, banco de dados e gerenciamento de mídia.

```bash
npm run lint
npm run typecheck
npm run build
```

Algumas validações adicionais disponíveis:

```bash
npm run test:filters
npm run test:contact
npm run test:admin
npm run test:admin-crud
npm run test:hero
npm run test:detail
```

## Segurança

- Variáveis sensíveis não são versionadas;
- chaves administrativas permanecem apenas no servidor;
- políticas de Row Level Security protegem os dados;
- o painel exige autenticação;
- contatos reais são desativados na versão de portfólio;
- dados públicos deste repositório são fictícios.

## Autor

Desenvolvido por **Thalles Leal**.

- [GitHub](https://github.com/Thalles714)
- [LinkedIn](https://www.linkedin.com/in/thalles-leal-tavares-9b0404294/)
