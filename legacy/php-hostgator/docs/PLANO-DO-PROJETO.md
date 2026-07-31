# Plano do Projeto — Piauí Tratores

Site institucional + catálogo de máquinas agrícolas usadas (tratores e implementos) para revenda no Piauí.  
Documento da **Parte 0** (análise e planejamento). Sem código de funcionalidade nesta etapa.

---

## 1. O que foi analisado

| Fonte | Local | Uso neste projeto |
|-------|--------|-------------------|
| Material do curso | `materiais-cursor-curso-gratuito/prd.md` + `security.md` | Princípios de segurança e convenções adotáveis; stack do material **não** cabe na Hostgator |
| Design system de referência (café) | `piaui/design-system.html` + `design-tokens.css` | **Só metodologia** de tokens (não cores/tipografia do café) |
| Logos do cliente | `piaui/logo/logo1.PNG`, `logo2.PNG` | Paleta, tom e elementos de assinatura |
| Referências UX | Popagro (página de produto), MF Rural (listagem/filtros) | Inspiração de clareza e filtros — sem copiar código |

> **Nota de caminhos:** os arquivos de design estão na raiz de `piaui/` (não em `design-reference/`). Foram lidos a partir desses caminhos reais.

---

## 2. Stack escolhida (e por quê)

### O que o material do curso recomenda

O PRD do material descreve o **NoCode Folio** com:

- Frontend: React + Vite + TypeScript  
- UI: Shadcn/UI + Tailwind CSS  
- Backend/BaaS: Supabase (Auth, Storage, PostgreSQL)  
- Segurança: mentalidade Zero Trust voltada a SPA React (ver `security.md` do curso)

### Decisão deste projeto

Essa stack **não** é adequada aqui: a hospedagem é **Hostgator compartilhada (cPanel)**, sem Node/build pipeline confiável e sem Supabase nativo. Deploy precisa ser simples (FTP/File Manager).

**Lacuna preenchida com a recomendação padrão acordada** (material não cobre catálogo dinâmico + admin em shared hosting):

| Camada | Escolha | Motivo |
|--------|---------|--------|
| Backend | **PHP 8+ nativo** (sem framework pesado) | Compatível com Hostgator; baixo custo; manutenção simples |
| Banco | **MySQL** | Padrão no cPanel Hostgator |
| Frontend público | **HTML semântico + CSS (design system próprio) + JavaScript vanilla** | Sem build step; SEO indexável server-side; deploy via FTP |
| Admin | Rotas próprias em `/admin`, login/senha com **bcrypt ou argon2**, CRUD de produtos + upload de imagens | Painel leigo, poucos cliques, sem jargão |
| Conversão | Botão WhatsApp com mensagem pré-preenchida por produto | Sem carrinho/checkout |

### Convenções do material que **vamos adotar** (adaptadas)

Mesmo mudando a stack, estes princípios do curso permanecem:

1. **Backend é a verdade absoluta** — validação no servidor sempre; front só melhora UX.  
2. **Nunca expor segredos no cliente** — credenciais DB, chaves e hashes só no PHP/servidor.  
3. **Não vazar dados sensíveis** — respostas e telas sem `password_hash`, etc.  
4. **Sanitização / anti-XSS** — escape de saída HTML; sem HTML cru de usuário sem sanitizar.  
5. **Admin separado do público** — código e rotas do painel isolados (`/admin`).  
6. **Sessão em cookie HttpOnly + Secure** — não usar `localStorage` para autenticação.  
7. **Mentalidade de produção** — código como se fosse auditado amanhã.  
8. **Nomenclatura de dados em PT-BR, minúsculo, snake_case** (quando modelarmos o banco).

---

## 3. Análise das logos (insumo para a Parte 1)

### Identidade

- Marca: **PIAUÍ TRATORES**  
- Tagline: *TRATORES | IMPLEMENTOS | MÁQUINAS EM GERAL*  
- Estilo: **moderno-industrial**, limpo e profissional — **não** rústico/grosseiro  
- Tipografia da marca: sans-serif condensada, bold, caixa alta  
- Alinha com o briefing: *“simples mas sofisticado, sem ser grosseiro”*

### Cores predominantes

| Papel | Observação |
|-------|------------|
| Verde agro (médio-escuro) | Trator, curva superior, palavra “TRATORES” (logo colorida) |
| Laranja/âmbar vibrante (~#F39200) | Curva inferior; destaque “PIAUÍ”; único acento forte |
| Preto | Fundo das artes |
| Branco | Versão monocromática / contraste |

Na Parte 1, a paleta do site deve derivar **dessas** cores (não do design system de café). Evitar o clichê creme + terracota genérico de IA, salvo se a logo já o exigir — aqui o eixo é **verde + laranja de maquinário + neutros claros/escuros**.

### Elemento de assinatura sugerido

1. **Curvas de horizonte em duas cores** (verde + laranja) — divisores de seção, detalhe de header/footer, underline de CTA  
2. **Silhueta do trator** — favicon, loading discreto, marca d’água leve (sem poluir)  
3. **Split de cor no nome** (PIAUÍ em laranja / TRATORES em verde) — hierarquia tipográfica da marca

---

## 4. Metodologia do design system de referência (para a Parte 1)

Extrair **estrutura**, não identidade visual do café:

- Tokens em `:root` agrupados: **cor → tipografia → espaçamento → grid → raio → sombra → motion**  
- Nomenclatura: `--color-*`, `--text-h1`…, `--space-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--duration-*`  
- Tipografia fluida (`vw` / `clamp`) + pesos nomeados (`--weight-*`)  
- Componentes documentados: botões **filled** / **hollow**, tags, cards de produto  
- `prefers-reduced-motion` obrigatório  
- Guia vivo (`design-system.html`) + tokens (`tokens.css`) como fonte única de verdade

---

## 5. Estrutura de pastas (criada)

```
piaui/site/
├── public/          # páginas públicas (home, catálogo, produto, landings, contato)
├── admin/           # painel (login + CRUD) — área protegida
├── assets/
│   ├── css/         # tokens, base, componentes, páginas
│   ├── js/          # scripts vanilla (filtros, WhatsApp, admin UX)
│   └── img/         # logos, ícones, placeholders (uploads de produto: pasta dedicada segura)
├── includes/        # PHP compartilhado (config, auth, DB, header/footer)
└── docs/            # PLANO-DO-PROJETO.md, security.md, futuros docs
```

Pastas vazias marcadas com `.gitkeep` onde necessário. **Nenhum código de página nesta etapa.**

---

## 6. Estrutura de páginas do site

### Público (SEO + conversão)

| Página | Função |
|--------|--------|
| Home institucional | Marca, proposta de valor, destaques do catálogo, CTA WhatsApp/contato |
| Catálogo / listagem | Grid de produtos + filtros (tipo, marca, condição — inspiração MF Rural, versão enxuta) |
| Página de produto | Detalhe limpo (inspiração Popagro): fotos, specs, CTA WhatsApp pré-preenchido |
| Landing Google Ads | Foco em conversão; pouco ruído; CTA forte |
| Landing Instagram | Ainda mais enxuta; visual + CTA WhatsApp |
| Contato / sobre (se necessário) | Dados da revenda, mapa/endereço, WhatsApp |
| Página 404 | Simples, com link ao catálogo |

URLs amigáveis (slug por produto) para indexação orgânica. Conteúdo renderizado no servidor (PHP) para crawlers.

### Admin (usuário leigo)

| Tela | Função |
|------|--------|
| Login | Usuário/senha; rate limit; sessão segura |
| Lista de produtos | Busca simples; editar / remover com confirmação clara |
| Formulário produto | Campos em português claro; upload de fotos; preview; salvar |
| (Opcional) Configurações | WhatsApp da loja, textos básicos — só se necessário |

Fluxo alvo: **poucos cliques**, sem jargão técnico, feedback visual óbvio (“salvo”, “excluído”).

---

## 7. Modelo de dados (visão preliminar — implementação depois)

Sugestão alinhada à convenção PT-BR / snake_case do material:

- `produtos` — título, slug, tipo, marca, modelo, ano, condição, descrição, preço (opcional), status (ativo/rascunho), datas  
- `produto_imagens` — produto_id, caminho, ordem, alt  
- `usuarios_admin` — login, password_hash, último acesso  
- `login_tentativas` (ou equivalente) — rate limiting  

Detalhamento de schema fica para a etapa de backend/CRUD.

---

## 8. Checklist das próximas 6 etapas

| # | Etapa | Entrega principal |
|---|--------|-------------------|
| **1** | Design system Piauí Tratores | `tokens.css`, `base.css`, guia vivo; paleta/tipografia das logos |
| **2** | Layouts públicos estáticos | Home, listagem, produto, landings Ads/IG — HTML/CSS sem banco ainda |
| **3** | Backend + banco | Conexão MySQL, schema, includes PHP, rotas públicas dinâmicas |
| **4** | Painel admin | Login seguro, CRUD produtos, upload de imagens (UX leiga) |
| **5** | Conversão + SEO | WhatsApp pré-preenchido, meta tags, sitemap, performance básica |
| **6** | Hardening + deploy Hostgator | Aplicar `security.md`, `.htaccess`, HTTPS, backups, checklist de produção |

---

## 9. Critérios de sucesso (lembrete)

1. Catálogo indexável no Google  
2. Landing eficaz para Google Ads  
3. Landing enxuta para Instagram  
4. Conversão via WhatsApp (sem checkout)  
5. Cliente leigo gerencia ~10–15 produtos/mês sozinho  
6. Roda de forma estável em Hostgator compartilhada  

---

*Documento gerado na Parte 0. Aguardar revisão do cliente/responsável antes da Parte 1.*
