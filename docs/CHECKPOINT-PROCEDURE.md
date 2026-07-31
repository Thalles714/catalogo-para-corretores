# Procedimento de checkpoint (legado) — ainda NÃO executado

**Parte 0A.1** · 2026-07-18  

Este documento lista os comandos previstos. **Nenhuma** destas ações foi executada nesta parte (conforme escopo: não mover `site/`, não `git init` ainda).

---

## 1. Pré-condições (aprovação humana)

- [ ] Aprovar o conteúdo de `LEGACY-MIGRATION.md` e este procedimento  
- [ ] Confirmar que não há segredos novos fora do `.gitignore`  
- [ ] Definir se o ZIP de backup fica fora do repo (recomendado: `C:\Users\Administrator\Backups\`)

---

## 2. Atualizar `.gitignore` (raiz do monorepo)

Criar/atualizar `C:\Users\Administrator\Projects\piaui\.gitignore` incluindo pelo menos:

```gitignore
# Secrets & env
.env
.env.*
!.env.example
**/.env
**/.env.*
!**/.env.example

# Legado PHP sensível
**/config.local.php
**/data/*.sqlite
**/data/*.sqlite-journal
**/data/logs/
**/uploads/products/*
!**/uploads/products/.htaccess

# Next / Node (futuro site/)
node_modules/
.next/
out/
dist/
coverage/
*.log
.DS_Store
Thumbs.db

# Backups locais
*.zip
backups/
```

Manter também o `.gitignore` interno do legado após o move.

**Verificação:** `git check-ignore -v` nos paths sensíveis após o init.

---

## 3. Backup compactado (fora do Git)

PowerShell (exemplo):

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dest = "C:\Users\Administrator\Backups\piaui-legacy-$stamp.zip"
New-Item -ItemType Directory -Force -Path "C:\Users\Administrator\Backups" | Out-Null
Compress-Archive -Path "C:\Users\Administrator\Projects\piaui\site" -DestinationPath $dest -Force
Get-Item $dest | Format-List FullName, Length, LastWriteTime
```

Não commitar o ZIP.

---

## 4. `git init` e primeiro commit

```powershell
cd C:\Users\Administrator\Projects\piaui
git init
git status
# Revisar que config.local.php, piaui.sqlite, .env NÃO aparecem
git add .gitignore docs logo design-tokens.css design-system.html prompts-cursor-piaui-tratores-v3-melhorado.md prompts-cursor-piaui-tratores.md fotos-reais site
git status
git commit -m "$(@'
Checkpoint: documentação 0A/0A.1 e preservação do legado PHP antes da stack Next.js.

'@)"
```

> Ajuste a mensagem ao estilo do repo. Não usar `--no-verify`. Não configurar `user.*` via projeto se já existir global.

---

## 5. Mover `site/` com `git mv`

```powershell
cd C:\Users\Administrator\Projects\piaui
New-Item -ItemType Directory -Force -Path legacy | Out-Null
git mv site legacy/php-hostgator
git status
git commit -m "$(@'
Move legado PHP para legacy/php-hostgator preservando histórico.

'@)"
```

**Só depois** disso a Parte 0B pode criar o app Next em `site/` vazio.

---

## 6. Verificar integridade pós-move

```powershell
Test-Path legacy\php-hostgator\public\index.php
Test-Path legacy\php-hostgator\includes\config.local.php
Test-Path legacy\php-hostgator\data\piaui.sqlite
Test-Path site   # deve ser False ou pasta vazia nova
git ls-files legacy/php-hostgator | Select-Object -First 20
git check-ignore -v legacy/php-hostgator/includes/config.local.php
git check-ignore -v legacy/php-hostgator/data/piaui.sqlite
# Opcional: php legacy/php-hostgator/scripts/e2e-admin.php (se paths internos aguentarem)
```

Confirmar: segredos continuam ignorados; arquivos tracked do legado acessíveis no novo path.

---

## 7. O que este procedimento NÃO faz

- Não cria Next.js  
- Não instala npm  
- Não cria projeto Supabase/Vercel/GitHub remote  
- Não aplica migrations  
- Não apaga o ZIP de backup  

---

## 8. Status de execução

| Passo | Status |
|-------|--------|
| Inventário / docs 0A.1 | Feito |
| Sanitização de senhas documentais | Feito (checkpoint) |
| `.gitignore` raiz | Feito |
| ZIP backup externo + SHA-256 | Feito |
| `git init` + commit 1 | Feito |
| Move → `legacy/php-hostgator/` + commit 2 | Feito (Move-Item + rename detection; `git mv` bloqueado no Windows por handle) |
| `site/` livre para Next.js (0B) | Pronto |
