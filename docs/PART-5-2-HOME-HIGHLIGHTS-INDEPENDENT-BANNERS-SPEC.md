# Especificação aprovada — Separação entre Catálogo e Destaques da Home

**Status:** Fonte de verdade do recurso (aprovada em entrevista grill-me).  
**Parte:** 5.2 — Destaques da Home como banners independentes.  
**Em caso de conflito** com relatórios anteriores, migrations legadas ou código antigo, **esta especificação prevalece**.

**Checkpoint de partida do trabalho:** `cffa2d1223289b8618f439aa00402db51cea0ace`  
**Status do Bloco 5 (contato + este recurso acoplado na mesma árvore local):** `Implementada/validando` — **não** Feito.

---

## 1. Definição dos dois sistemas

### Catálogo
Anúncios (imóveis, máquinas, implementos, etc.). Criar, editar, publicar, arquivar, excluir, enviar foto ou trocar capa afeta **somente** o catálogo e a página do anúncio.

### Destaques da Home
Dois **banners promocionais independentes**, controlados **somente** em `/admin/destaques` (ou rota equivalente).  
Servem para divulgar o que o admin quiser (bem à venda, evento, Black Friday, aviso institucional).  
**Não** são anúncios do catálogo e **não** referenciam anúncios.

### Limites
| Direção | Permitido? |
|---|---|
| Catálogo → Destaques | **Nunca** |
| Destaques → Catálogo | **Nunca** |

---

## 2. Modelo funcional aprovado (Modelo A)

Cada slot é um registro de banner com campos próprios.

### Campos
| Campo | Obrigatório para slot completo | Notas |
|---|---|---|
| Layout | Sim | `left_content`, `right_content`, `center_content` |
| Chamada curta (`eyebrow`) | Não | Ex.: “Black Friday” |
| Título | Sim* | *Com imagem, para slot ativo completo |
| Texto complementar (`body`) | Não | 1–2 linhas |
| Preço (`price_label`) | Não | Texto livre promocional |
| Imagem | Sim* | Bucket `home-highlights`; nunca `listing_photos` |
| Botão ativo | Não | |
| Texto do botão | Se botão on | Padrão “Saiba mais” |
| Destino | Se botão on | `url` **ou** `company_whatsapp` (só o **tipo**; sem copiar número) |
| URL | Se destino = url | Interna ou externa validada |
| Slot ativo | Sim | Desativar ≠ apagar o registro |

### Layouts
1. Texto à esquerda (existente)  
2. Texto à direita (existente)  
3. Texto central (novo)

### Imagem (servidor)
- Formatos: JPEG / PNG / WebP (MIME real, não extensão)  
- Mínimo técnico: **lado maior ≥640 px e lado menor ≥360 px**  
- Formato recomendado/prioritário: **horizontal 16:9**; vertical e quadrado são aceitos e recortados pelo Hero  
- Máximo: **3 MB**  
- Arquivo não vazio; erro de leitura → rejeição  
- Autorização administrativa obrigatória  
- Não confiar só em `accept`, JS do browser ou dimensões do frontend  

### WhatsApp
- Persistir apenas `destination_type = company_whatsapp`  
- **Não** copiar o número para o banner  
- Resolver contato padrão (Bloco 5) **em tempo de leitura**  
- Sem número válido → sem `wa.me`; estado seguro no admin e na Home  

### URL livre
- Links internos (`/…`) e externos (`http`/`https`)  
- Bloquear `javascript:`, `data:` e protocolos inseguros  
- Normalizar internos sem depender do domínio local  
- **Não** exigir vínculo com anúncio; **não** consultar o catálogo  

### Slots fixos
- Sempre **slot 1** e **slot 2** persistentes  
- Desativar = estado visual (placeholder); **não** remove registro  
- Não criar outro banner; não preencher com anúncio; não reordenar; não apagar conteúdo silenciosamente  

### Completo vs placeholder
Slot completo público = `is_active` + título não vazio + imagem própria.  
Caso contrário → **placeholder do módulo Destaques** (artes rurais/máquina por enquanto, substituíveis depois).  
Placeholder **nunca** usa capa/galeria/anúncio/último upload/imagem removida.  
Placeholder público **também não vaza** layout, textos ou CTA salvos em rascunho incompleto — esses campos só aparecem na Home quando o slot está completo (o admin continua podendo editá-los).

### Animação (2 faces de cubo)
- Dados dos 2 banners separados do estado da face atual, direção, timer e `prefers-reduced-motion`  
- Sem clone / terceira posição virtual  
- Face 1 → 2 = avanço; Face 2 → 1 = retorno  
- Setas E/D levam à outra face; direção visual pelo estado atual  
- Referência visual: `docs/videos.mp4`  

### Snapshot único (migration)
Pode copiar **uma vez**: título, preço textual, URL pública do anúncio.  
**Não** copiar: foto, cover path, photo ID, categoria/localização/status por referência, nada que mantenha sincronização.  
Após o snapshot, mudanças no anúncio **não** afetam o banner.

---

## 3. Matriz de efeitos

| Ação | Catálogo | Destaques |
|---|---|---|
| Criar / editar / publicar anúncio | Altera | **Não altera** |
| Enviar / trocar / remover foto ou capa | Altera | **Não altera** |
| Arquivar / excluir anúncio | Altera | **Não altera** |
| Anúncio recente / featured / com foto | — | **Nunca preenche slot** |
| Editar banner / imagem / CTA / ativo | **Não altera** | Altera |
| Desativar slot | **Não altera** | Placeholder (registro permanece) |

---

## 4. Critérios de aceitação (testáveis)

1. Cadastrar/editar/publicar/arquivar/excluir anúncio não altera nenhum campo dos 2 banners.  
2. Enviar foto / trocar capa não altera banners.  
3. Destaques só mudam por ação explícita em `/admin/destaques`.  
4. Nenhum fallback busca recent, featured, capa ou `listing_photos`.  
5. Modelo ativo sem uso de `listing_id` / `image_id` / FK para listings no reader.  
6. Remover imagem → placeholder do módulo; nunca capa do anúncio.  
7. Upload rejeita lado maior &lt;640 px, lado menor &lt;360 px ou arquivo &gt;3 MB no servidor; recomenda horizontal 16:9 sem exigir orientação.  
8. WhatsApp = tipo apenas; URL sanitizada.  
9. Animação pendular sem loop infinito.  
10. Isolamento: fingerprint integral dos 2 slots antes/depois de mutações de catálogo.

---

## 5. Fora de escopo nesta entrega

- Editor visual livre (drag)  
- Datas de campanha  
- Seletor de anúncio  
- Troca definitiva das artes de placeholder  
- Commit / push / migration remota / marcar Bloco 5 como Feito  

---

## 6. Decisão de migration (proteções)

Ver relatório do Bloco 5 e comentários nas migrations:

- `20260724180000_…` auditada e limitada a infraestrutura de mídia do bucket.  
- `20260724190000_…` modelo A (campos de banner + snapshot permitido).  
- `20260724191000_…` corretiva: remove colunas/FK legadas `listing_id` / `image_id` do modelo ativo.

Nenhuma migration remota neste trabalho.
