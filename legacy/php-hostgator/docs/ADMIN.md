# Painel administrativo — Piauí Tratores

## Acesso local

- URL: http://localhost:8080/admin/login.php
- Usuário padrão criado pelo instalador: `admin`
- **Senha:** definida por você na instalação (variável de ambiente ou argumento CLI). Não há senha padrão versionada neste repositório.

### Definir ou redefinir a senha

1. Na primeira instalação, execute o instalador informando uma senha forte (veja abaixo).
2. Se o usuário `admin` já existir e você precisar trocar a senha, atualize o hash no banco com um script local temporário que chame `auth_hash_password()` / `password_hash`, ou reinstale o banco apenas em ambiente de desenvolvimento (isso apaga dados locais).
3. Em produção, use senha longa (≥ 12 caracteres), exclusiva, e nunca a documente em arquivos versionados.

```bash
cd site
# Opção A — variável de ambiente (PowerShell)
$env:PIAUI_ADMIN_PASSWORD = "sua-senha-forte-aqui"
php includes/install-db.php

# Opção B — argumento CLI
php includes/install-db.php "sua-senha-forte-aqui"
```

## Instalação do banco

```bash
cd site
php includes/install-db.php
```

- Local (padrão): SQLite em `data/piaui.sqlite` (não versionado)
- Produção Hostgator: copie `config.local.example.php` → `config.local.php`, use `driver => mysql` e importe `docs/schema.mysql.sql` no phpMyAdmin. Depois rode o install (ou crie o usuário admin manualmente).

## Segurança (resumo)

- Sessão HttpOnly + SameSite=Strict; expira por inatividade (30 min) e tempo absoluto (8 h)
- CSRF em todos os formulários
- Rate limit de login (5 tentativas / 15 min)
- Senha com Argon2id (ou bcrypt)
- Upload: MIME real, extensão, máx. 5 MB, nome aleatório, pasta sem execução PHP
- Prepared statements em todas as queries
- `/admin` exige autenticação; `data/` e `includes/` bloqueados na web

## Teste automatizado

Defina a mesma senha do admin local antes de rodar:

```bash
# PowerShell
$env:PIAUI_ADMIN_PASSWORD = "sua-senha-forte-aqui"
php scripts/e2e-admin.php
```
