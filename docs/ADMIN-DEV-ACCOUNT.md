# Conta administrativa de desenvolvimento

Os comandos abaixo são executados somente no terminal, dentro de `site/`.
Eles usam a Auth Admin API e a chave server-side para criar, promover, alterar
senha ou revogar uma conta administrativa. O trigger `handle_new_user()` cria
todo perfil como `role = 'user'`; os comandos só consideram sucesso depois de
confirmar a alteração em `public.profiles`.

## Uso local

```powershell
cd site
$env:PIAUI_ADMIN_EMAIL = "seu-email-de-desenvolvimento"
$env:PIAUI_ADMIN_CONFIRM = "LOCAL"
# Defina SUPABASE_SERVICE_ROLE_KEY apenas na sessão atual.
npm run admin:create
```

O comando solicita a senha temporária em prompt oculto. Também aceita
`PIAUI_ADMIN_PASSWORD` para automação local, mas não a imprime nem a grava.
Use uma senha com no mínimo 12 caracteres; 14 ou mais é recomendado.
Para validar a configuração sem criar usuário nem alterar papéis:

```powershell
npm run admin:create -- --dry-run
```

## Conta existente

Informe o e-mail por `PIAUI_ADMIN_EMAIL` ou `--email`; cada operação precisa
ser escolhida explicitamente:

```powershell
npm run admin:promote -- --email admin@exemplo.local
npm run admin:password -- --email admin@exemplo.local
npm run admin:revoke -- --email admin@exemplo.local
```

`admin:password` pede a nova senha em prompt oculto quando
`PIAUI_ADMIN_PASSWORD` não estiver definido. `admin:revoke` é suportado pelo
modelo atual porque o enum de `public.profiles.role` inclui `user`; ele reduz
apenas o papel, sem apagar a conta Auth.

## Proteções

- A chave privilegiada é exclusivamente `SUPABASE_SERVICE_ROLE_KEY`, usada
  apenas pelo processo no terminal; nunca a exponha em `NEXT_PUBLIC_*`.
- O destino local exige `PIAUI_ADMIN_CONFIRM=LOCAL`.
- Qualquer Supabase remoto é bloqueado por padrão. Para um projeto de
  desenvolvimento já conferido, use `--allow-remote` e
  `PIAUI_ADMIN_CONFIRM=REMOTE`.
- `admin:create` não altera uma conta existente: ele falha e orienta a usar
  uma operação explícita. As demais operações localizam o usuário Auth pelo
  e-mail antes de agir.
- O script não muda RLS, não cria endpoint público e não altera a proteção de
  `/admin`.

Depois do sucesso, entre em `/login` e abra `/admin`. O acesso continua
dependendo de `requireAdmin()` e de `public.is_admin()` no banco.
