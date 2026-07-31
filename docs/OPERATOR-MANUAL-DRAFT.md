# Manual do operador (rascunho) — painel admin

**Atualizado:** 2026-07-26  
**Público:** cliente / operador leigo  
**Status:** rascunho pré-fechamento — sem screenshots finais; revisar na oficial Parte 7.

Pré-requisito: acesso ao painel (`/login`) com e-mail e senha fornecidos.

---

## 1. Entrar e sair

1. Abra o site e vá em **Entrar** (ou `/login`).
2. Digite e-mail e senha → **Entrar**.
3. Para sair: use **Sair** no menu do painel.

Se não lembrar a senha, peça a um administrador (não há auto cadastro público).

---

## 2. Criar um anúncio

1. No topo do painel, **Novo** → escolha **Máquina** ou **Imóvel rural**.
2. Preencha pelo menos título e dados básicos. O rascunho pode salvar sozinho enquanto você edita.
3. Vá à etapa de **fotos** e envie pelo menos **uma** foto boa (obrigatória para publicar).
4. Defina a **capa** (foto principal) e a ordem da galeria, se quiser.
5. Em **Revisar**, confira preço, cidade e status comercial (Disponível / Reservado / Vendido).
6. Clique em **Publicar**. O anúncio aparece no site público.

**Dica:** sem foto válida, a publicação fica bloqueada — adicione a foto primeiro.

---

## 3. Editar, despublicar e arquivar

| Ação | Onde | Efeito no site |
|------|------|----------------|
| Editar | Lista → anúncio → **Editar** | Mudanças no publicado entram no ar após salvar |
| Despublicar | Status de publicação → rascunho | Some do catálogo (URL deixa de abrir) |
| Arquivar | Arquivar | Some do catálogo; dá para reabrir depois |
| Marcar vendido | Status comercial → Vendido | Some da lista; a URL antiga pode continuar com aviso “Vendido” |

Se outra pessoa (ou outra aba) salvou o mesmo anúncio enquanto você editava, o painel avisa **conflito**. Clique em **Recarregar** e confira de novo antes de alterar.

---

## 4. Fotos

- Formatos: JPEG, PNG ou WebP; tamanho máximo por arquivo conforme o painel (cerca de 5 MB).
- Pode trocar capa, reordenar e excluir fotos.
- Em anúncio **publicado**, não remova a última foto — despublique antes se precisar zerar a galeria.

---

## 5. Destaques da Home (só administrador)

Rota: `/admin/destaques`.

1. Há **dois** banners. O Destaque 1 abre primeiro na Home.
2. Para cada um: título, textos, imagem própria, texto alternativo (acessibilidade), CTA opcional (link ou WhatsApp da empresa).
3. Agenda (início/fim): o banner só aparece na Home dentro da janela.
4. **Trocar os dois** inverte o conteúdo dos slots.
5. Slot incompleto (sem título ou sem imagem, ou inativo) **não** aparece como anúncio real — a Home usa placeholder limpo.

Os destaques **não** são o catálogo: mudar um anúncio **não** altera os banners.

---

## 6. Contato WhatsApp (só administrador)

Rota: `/admin/contato`.

1. Defina o **WhatsApp padrão da empresa** (número com DDI, só dígitos).
2. Nos anúncios, escolha usar o da empresa **ou** um número específico daquele item.
3. Sem número válido, o botão de WhatsApp **não aparece** (evita link quebrado).

---

## 7. Usuários e papéis (só administrador)

Rota: `/admin/usuarios`.

| Papel | Pode |
|-------|------|
| **Admin** | Tudo: catálogo, destaques, contato, usuários |
| **Editor** (gerente de catálogo) | Criar/editar anúncios e fotos; **não** vê Destaques, Contato nem Usuários |

Não é possível remover o **último** administrador — sempre deve restar alguém com acesso total.

---

## 8. Atalhos

| O quê | Endereço |
|-------|----------|
| Visão geral | `/admin` |
| Máquinas | `/admin/maquinas` |
| Imóveis | `/admin/imoveis` |
| Destaques | `/admin/destaques` |
| Contato | `/admin/contato` |
| Usuários | `/admin/usuarios` |
| Site público | `/` · `/maquinas` · `/fazendas-sitios` |

---

## 9. O que este manual ainda não cobre

- Landing pages de anúncios pagos e Google Tag Manager (depois do fechamento).
- Passo a passo de publicação no domínio definitivo (Parte 7).
- Inventário real do cliente (fotos e textos finais).
