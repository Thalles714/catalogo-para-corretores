# Plano de Segurança

**Atualizado:** Parte **0B.2** (2026-07-18). Migrações RLS em `site/supabase/migrations/`. Projeto remoto **não** provisionado neste workspace.

Documentos: `ADMIN-BOOTSTRAP.md`, `STORAGE-PLAN.md`, `STATUS-BEHAVIOR.md`, `SUPABASE-SETUP.md`, `LEGACY-MIGRATION.md`.

---

## 1. Princípios

1. Backend (Server Actions / Route Handlers / RLS) é a verdade absoluta.
2. UI de `/admin` é otimista — nunca suficiente sozinha.
3. `authenticated` ≠ `admin`.
4. Segredos nunca no bundle client (`NEXT_PUBLIC_*` só anon URL/key e GTM id).
5. `service_role` apenas em scripts server-side controlados — **nunca** no browser.
6. Em dúvida, negar.

---

## 2. Autenticação

| Tema | Decisão |
|------|--------|
| Método | E-mail + senha (Supabase Auth) |
| Cadastro público | **Desabilitado** (painel Auth + ausência de UI de signup) |
| Primeiro admin | Criado **manualmente** no Dashboard; promoção por SQL — ver `ADMIN-BOOTSTRAP.md` |
| Sessão | Cookies via `@supabase/ssr` |
| Refresh | `proxy.ts` (Next.js 16+) |
| Verificação | `getUser()` / `getClaims()` em mutações |
| Mensagens de login | Genéricas (sem revelar se o e-mail existe) |
| Migração de senhas PHP | **Proibida** — novo usuário Auth |

---

## 3. Autorização (RBAC)

### Camadas

1. **Proxy:** redirect se não autenticado em `/admin/*`.
2. **DAL / Server Action:** `requireAdmin()` consulta profile/claim.
3. **RLS:** `is_admin()` em todas as escritas.

### Função SQL (implementada na migração 201)

```sql
CREATE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$$;
```

Papéis: `user` | `admin`. Sem parâmetros (não consulta UUID arbitrário). Políticas RLS: migração `20260718120300_rls_policies.sql`.

### Políticas (por tabela de negócio)

| Operação | anon | authenticated não-admin | admin |
|----------|------|-------------------------|-------|
| SELECT público | só `published` (+ joins necessários) | idem | todos (admin UI) |
| INSERT/UPDATE/DELETE | deny | deny | allow via `is_admin()` |

Views ou policies separadas podem restringir colunas sensíveis se no futuro houver mais papéis.

---

## 4. RLS — esboço por recurso

### `listings` (+ details + photos metadata)
- SELECT público: `publication_status = 'published'`.
- Escrita: `is_admin()`.
- Admin SELECT: `is_admin()` (para drafts/archived).

### `categories` / `brands`
- SELECT: ativo + público, ou tudo para admin.
- Escrita: `is_admin()`.

### `profiles`
- Usuário lê só o próprio perfil; não eleva `role` via client.
- UPDATE de `role`: somente service role / SQL Editor (nunca policy que permita self-promote).
- Nenhuma Server Action ou Client Component pode promover admin.

### Escrita administrativa
Usuário autenticado comum **não** realiza INSERT/UPDATE/DELETE em `listings`, detalhes, `listing_photos`, `categories`, `brands` nem objetos do bucket — RLS nega mesmo se a UI falhar.

---

## 5. Storage

Especificação completa: **`STORAGE-PLAN.md`**.

| Tema | Decisão |
|------|--------|
| Bucket | `listing-images` |
| Path | `{listing_id}/{uuid}.jpg\|png\|webp` |
| Upload / update / delete | somente admin |
| Leitura | pública **somente** imagens de anúncios `published` (ou alternativa UUID + sem list) |
| Tipos | JPEG, PNG, WebP |
| Tamanho | **5 MB**/arquivo (padrão 0A.1) |
| Validação | magic bytes / MIME real no servidor |
| Nome original | descartado |

### Órfãos
Toda exclusão de foto/listing deve remover o objeto no Storage na mesma Server Action; falhas devem ser logadas e reportadas.

---

## 6. Validação server-side

- Schemas Zod compartilhados; validação **obrigatória** no servidor.
- Não confiar em `listing_type`, `role`, `storage_path`, `is_featured` vindos do client sem revalidar.
- Prevenir IDOR: ações por `id` confirmam existência, tipo e permissão.
- Filtros públicos: whitelist de sort keys e enums.

---

## 7. Upload seguro (Parte 4 — requisitos)

1. Aceitar só extensões/MIME allowlist.
2. Verificar assinatura do arquivo (magic bytes).
3. Gerar UUID para o nome.
4. Não servir upload direto do browser ao bucket com policy frouxa sem passar pelo servidor (ou signed upload estritamente escopado a admin).
5. Preview local antes do commit.
6. Ao substituir capa, remover arquivo antigo.

---

## 8. Superfície Next.js

| Risco | Mitigação |
|-------|-----------|
| Server Action sem auth | `requireAdmin()` no início |
| Proxy bypass | RLS + DAL |
| Error leaking | mensagens genéricas ao client; log interno |
| CSP / headers | Parte 7 |
| Dependências | audit na Parte 7; sem update quebrador automático |

---

## 9. Segredos e repositório

- `.env*.local` no `.gitignore`.
- `.env.example` sem valores reais.
- Não versionar `config.local.php` do legado nem chaves Supabase.
- Auditar que `service_role` não aparece em Client Components nem em strings commitadas.

---

## 10. CRECI e dados pessoais

- Exibir apenas `CRECI 0000/UF — Demonstração` até validação jurídica humana.
- Não inventar nome de corretor, PF/PJ, endereço ou CNPJ.
- Tracking (Parte 6): sem PII em URLs/analytics; consentimento documentado — sem declarar LGPD completa sem revisão.

---

## 11. Testes de segurança mínimos (Partes 4 e 7)

- Anônimo → `/admin` redirecionado; writes negadas.
- Authenticated não-admin → UI e API/RLS negam writes.
- Admin → CRUD permitido.
- Tentativa de elevação de role pelo client → falha.
- Upload inválido → rejeitado.
- Slug duplicado → erro claro.
