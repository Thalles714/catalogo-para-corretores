# Segurança do Projeto — Piauí Tratores

Documento obrigatório da **Parte 0**. Estas regras valem para **todo** o código do site (público, admin, uploads, formulários e deploy).

Prioridade: código **seguro**, escalável o suficiente para o escopo, e manutenível — não “vibe coding” sem verificação.

---

## 1. Origem das diretrizes

### 1.1 Material do curso (`materiais-cursor-curso-gratuito/security.md`)

O material foca em **React/Vite (SPA)**. Os princípios abaixo **foram priorizados e adaptados** para PHP + MySQL + HTML estático neste projeto:

| Princípio do curso | Como aplicamos aqui |
|--------------------|---------------------|
| Backend é a verdade absoluta | Toda regra de negócio e autorização no **PHP**; JS só melhora UX |
| Nunca confiar só na validação do front | Validar de novo no servidor (contato, filtros, admin, upload) |
| Gestão de segredos (nunca no bundle Vite) | Credenciais só em config **fora do document root** ou env do servidor; nunca em JS/CSS/HTML público |
| Proteção contra vazamento de dados | Não retornar/exibir `password_hash`, dumps de erro, IDs internos desnecessários |
| Anti-XSS (`dangerouslySetInnerHTML` proibido no React) | Escape de saída HTML (`htmlspecialchars`); sem HTML de usuário sem sanitização |
| Não carregar lógica admin no público | Painel só em `/admin`; includes sensíveis fora de URLs públicas |
| Sessão: preferir cookies HttpOnly + Secure | Sessão PHP com cookie `HttpOnly`, `Secure`, `SameSite` |
| Criticar pedidos inseguros | Recusar padrões como “salvar senha no localStorage” |
| Mentalidade de produção | Tratar o código como se fosse auditado amanhã |

O PRD do curso (RLS Supabase, etc.) **não** se aplica diretamente; o equivalente em PHP é: **autorização em cada request do admin** + prepared statements + least privilege no MySQL.

### 1.2 Lacunas preenchidas para Hostgator / PHP

O material **não** detalha shared hosting, `.htaccess`, upload em PHP ou CSRF em formulários clássicos. Estas seções (2–11) seguem o padrão acordado do projeto + boas práticas OWASP adaptadas.

---

## 2. Princípio geral: Zero Trust no servidor

1. Todo input é **não confiável** até validar e sanitizar.  
2. Autenticação/autorização é checada **em cada página/ação** do admin (não só no login).  
3. Erros técnicos vão para **log interno**; o usuário vê mensagem genérica.  
4. Em dúvida, **negar** o acesso ou a operação.

---

## 3. Sanitização e validação de input

Aplicar em: formulário de contato, painel admin, filtros de busca/listagem, query strings, uploads e qualquer campo POST/GET/COOKIE.

### 3.1 Validação (aceitar só o esperado)

- Tipar e restringir: inteiros com `filter_input` / casts; enums (tipo de máquina, condição) contra **lista branca**; e-mails com filtro adequado; telefone com formato esperado.  
- Comprimento máximo por campo (título, descrição, etc.).  
- Slugs e IDs: apenas caracteres permitidos (`[a-z0-9-]` para slug; int positivo para id).  
- Filtros de busca: whitelist de colunas ordenáveis e de valores de filtro — **nunca** usar nome de coluna vindo do usuário na SQL.

### 3.2 Sanitização / escape na saída

- Ao imprimir no HTML: `htmlspecialchars($valor, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')`.  
- Atributos HTML e URLs: validar URL (`https`/`http`/`wa.me` conforme regra) antes de colocar em `href`.  
- WhatsApp: montar mensagem com `rawurlencode`; não injetar HTML na URL.  
- **Não** usar `echo $_GET[...]` sem escape.  
- Conteúdo rico (se algum dia existir): sanitizar com allowlist de tags; por padrão, texto puro.

### 3.3 Contato e spam

- Campos obrigatórios + honeypot e/ou rate limit por IP.  
- Não refletir input bruto na página de “obrigado” sem escape.

---

## 4. Banco de dados: prepared statements obrigatórios

- **Sempre** PDO (ou mysqli) com **prepared statements** / queries parametrizadas.  
- **Nunca** concatenar variáveis do usuário na SQL (`"WHERE id = $id"` é proibido).  
- Usuário MySQL da aplicação com **privilégio mínimo** (SELECT/INSERT/UPDATE/DELETE nas tabelas necessárias; sem DROP/FILE/SUPER).  
- Credenciais em arquivo de config **não versionado** (ex.: `includes/config.local.php` no `.gitignore`) ou fora de `public_html`.  
- Charset: `utf8mb4` na conexão.

---

## 5. Painel admin: autenticação e sessão

### 5.1 Senhas

- Hash com **`password_hash()`** usando `PASSWORD_ARGON2ID` (preferencial se disponível no PHP da Hostgator) ou `PASSWORD_BCRYPT`.  
- Verificar com `password_verify()`.  
- Nunca armazenar senha em texto puro; nunca logar senha.  
- Política mínima: senha longa o suficiente (ex.: ≥ 12 caracteres) para a conta do dono.

### 5.2 Sessão

- `session_set_cookie_params` com: `httponly` = true, `secure` = true (produção HTTPS), `samesite` = `Strict` ou `Lax`.  
- Regenerar ID de sessão após login bem-sucedido (`session_regenerate_id(true)`).  
- **Expiração**: timeout de inatividade (ex.: 30–60 min) + tempo máximo absoluto de sessão.  
- Logout destrói sessão e invalida cookie.

### 5.3 Rate limiting e força bruta

- Registrar tentativas falhas por IP e/ou usuário (tabela ou arquivo controlado).  
- Após N falhas (ex.: 5 em 15 min): bloquear temporariamente e mensagem genérica (“Credenciais inválidas”).  
- Mesma mensagem genérica quando usuário não existe (evitar enumeração).  
- Opcional: atraso progressivo entre tentativas.

### 5.4 Autorização

- Todo script em `/admin` (exceto login) exige sessão válida no topo do arquivo.  
- Ações destrutivas (excluir produto/imagem) exigem POST + CSRF + confirmação explícita.

---

## 6. Proteção CSRF

- Token CSRF por sessão em **todos** os formulários do admin (criar/editar/excluir/upload/login se aplicável).  
- Campo hidden + verificação no servidor com comparação em tempo constante (`hash_equals`).  
- Métodos mutáveis apenas via **POST** (não excluir via GET).  
- Formulário de contato público: token ou mecanismo anti-automação equivalente.

---

## 7. Upload de imagens (validação estrita)

Checklist obrigatório no servidor:

| Controle | Regra |
|----------|--------|
| Extensão | Whitelist: `.jpg`, `.jpeg`, `.png`, `.webp` (e `.gif` só se necessário) |
| MIME real | Verificar com `finfo_file` / Fileinfo — **não** confiar só em `$_FILES['type']` |
| Conteúdo | Confirmar que é imagem (`getimagesize` ou equivalente) |
| Tamanho | Limite máximo (ex.: 2–5 MB por arquivo); respeitar `upload_max_filesize` |
| Renomeação | Nome gerado no servidor (UUID/random); **nunca** usar o nome original do cliente como path final |
| Armazenamento | Preferir pasta **fora** de scripts executáveis; se dentro do webroot, `.htaccess` negando execução de PHP na pasta de uploads |
| Permissões | Arquivos não executáveis; diretório sem listagem pública desnecessária |
| Quantidade | Limite de imagens por produto |
| Remoção | Ao excluir produto/imagem, apagar arquivo órfão com path validado (sem path traversal) |

Rejeitar SVG/HTML/PHP disfarçados. Bloquear nomes com `../`, null bytes, etc.

---

## 8. Cabeçalhos de segurança HTTP

Enviar via PHP e/ou `.htaccess` (Apache na Hostgator):

| Cabeçalho | Objetivo |
|-----------|----------|
| `Content-Security-Policy` | Restringir scripts/estilos/imagens a fontes confiáveis; evitar inline desnecessário |
| `X-Frame-Options: DENY` (ou CSP `frame-ancestors`) | Anti-clickjacking |
| `X-Content-Type-Options: nosniff` | Evitar MIME sniffing |
| `Referrer-Policy: strict-origin-when-cross-origin` (ou mais restritiva) | Controlar vazamento de URL em Referer |
| `Permissions-Policy` | Desabilitar APIs não usadas (câmera, mic, etc.) quando possível |
| `Strict-Transport-Security` (HSTS) | Após HTTPS estável |

Ajustar CSP conforme CDNs de fonte (se houver) sem abrir `'unsafe-inline'` sem necessidade.

---

## 9. HTTPS e `.htaccess`

- Forçar HTTPS: redirect 301 de HTTP → HTTPS.  
- Ocultar listagem de diretórios (`Options -Indexes`).  
- Bloquear acesso direto a includes/config sensíveis se caírem sob o webroot.  
- Negar execução de scripts na pasta de uploads.  
- Ideal: document root do domínio aponta só para a pasta pública; `includes/` e configs ficam **acima** de `public_html` quando a Hostgator permitir.

Exemplo conceitual (implementação na etapa de deploy — não é código de funcionalidade desta Parte 0):

```apache
# Forçar HTTPS
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

Options -Indexes
```

---

## 10. Erros, logs e ambiente

### Produção

- `display_errors = Off`  
- `log_errors = On` → arquivo de log **fora** do webroot ou protegido  
- Mensagens ao usuário: genéricas (“Não foi possível salvar. Tente de novo.”)  
- **Nunca** exibir stack trace, SQL, caminhos de arquivo ou credenciais

### Desenvolvimento

- Logs detalhados locais ok; não copiar `php.ini` de dev para produção.

---

## 11. Backups

A Hostgator oferece backup automático — **não depender só disso**.

Recomendações:

1. **Banco:** script/cron (ou tarefa manual semanal) com `mysqldump` (ou export pelo phpMyAdmin) para arquivo datado; guardar cópia offline (drive/PC do cliente).  
2. **Arquivos:** backup periódico de uploads + código (ZIP via cPanel ou FTP).  
3. Testar restauração pelo menos uma vez antes do go-live.  
4. Não versionar dumps com dados reais em repositório público.  
5. Após mudanças grandes (schema, admin), backup imediato antes do deploy.

---

## 12. Outras práticas obrigatórias

- Dependências: neste stack (PHP nativo + vanilla) **minimizar** libs externas; se houver, manter atualizadas.  
- `.gitignore`: config local, `.env`, uploads de usuários, logs, dumps.  
- Formulários: método POST para mutações; tokens CSRF.  
- IDs em URLs: validar ownership/existência no admin antes de editar/excluir.  
- Números de WhatsApp e configs sensíveis: só no servidor/config, não hardcode espalhado sem necessidade.

---

## 13. Checklist — antes de subir para produção

Use esta lista no go-live (etapa 6):

### Configuração e segredos

- [ ] HTTPS ativo no domínio (certificado SSL Hostgator)  
- [ ] Redirect HTTP → HTTPS funcionando  
- [ ] `display_errors` desligado; logs ativos e inacessíveis pela web  
- [ ] Credenciais MySQL só em config protegida (não no Git público)  
- [ ] Senha do admin forte; hash argon2id/bcrypt verificado  
- [ ] Conta MySQL com privilégios mínimos  

### Aplicação

- [ ] Todas as queries com prepared statements  
- [ ] CSRF em todos os formulários admin  
- [ ] Rate limit de login testado  
- [ ] Sessão expira; cookie Secure + HttpOnly + SameSite  
- [ ] Upload: MIME real, tamanho, rename, pasta sem execução PHP  
- [ ] Escape HTML em todas as saídas de dados de usuário/produto  
- [ ] Filtros de busca com whitelist (sem SQL dinâmico inseguro)  
- [ ] Cabeçalhos de segurança (CSP, X-Frame-Options, nosniff, Referrer-Policy, HSTS)  
- [ ] `/admin` inacessível sem login; páginas sensíveis não indexáveis (`noindex` no admin)  

### Infra e backup

- [ ] `.htaccess`: HTTPS, `-Indexes`, bloqueio de includes/uploads executáveis  
- [ ] Backup MySQL + arquivos feito e restaurável  
- [ ] Teste de fluxo: login → criar produto com foto → editar → WhatsApp → logout  
- [ ] Remover arquivos de teste, phpinfo, dumps e usuários demo  

### Conteúdo e SEO (relacionado a risco)

- [ ] Formulário de contato sem vazar erros de servidor  
- [ ] Links WhatsApp com números corretos (sem dados pessoais extras desnecessários na URL)

---

## 14. Comportamento esperado no desenvolvimento (Cursor / equipe)

Herdado e adaptado do material do curso:

- Se pedirem atalho inseguro (senha em `localStorage`, SQL concatenada, desligar CSRF “só por enquanto”), **recusar e corrigir** para o padrão deste documento.  
- Comentários no código admin quando algo for “só UX”: a **autorização real** é no PHP.  
- Qualquer nova feature passa por esta checklist mental antes do merge/deploy.

---

*Documento gerado na Parte 0. Revisar junto com `PLANO-DO-PROJETO.md` antes da Parte 1.*
