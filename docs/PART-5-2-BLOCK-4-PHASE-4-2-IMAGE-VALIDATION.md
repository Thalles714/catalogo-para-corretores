# Parte 5.2 — Bloco 4 · Fase 4.2: validação server-side de imagem

**Status:** implementada; validação local em curso (sem commit neste relatório).  
**HEAD de contexto:** `eb2bce6` (Fase 4.1 — media invariants).  
**Migrations:** nenhuma (não alterar 4.1).

## Objetivo

Biblioteca server-only de validação de fotos de anúncio: MIME declarado (não confiável), magic bytes / assinatura real, coerência MIME↔conteúdo, limites de tamanho/dimensões, parsers defensivos JPEG/PNG/WebP, erros tipados seguros — **sem** upload, Storage write, Server Actions, UI, galeria ou publish gate.

## Escopo

- Contrato centralizado (`listing-photo-contract.ts`)
- Validação (`image-validation.ts`) com parsers internos (Opção A do plano 4.0)
- Testes unitários locais sem Docker/Supabase/rede/secrets
- Script `npm run test:image-validation`
- Documentação desta fase + atualização do overview de etapas

## Fora de escopo (explícito)

- Alterar migration/policies da Fase 4.1
- Upload / escrita Storage / compensação (4.3)
- Server Actions / Route Handlers de mídia
- UI de galeria, capa, reorder, delete
- Gate `photo_required` (4.6)
- Decode de pixels, EXIF, transform, `sharp`, CDN
- Commit / push / ambiente remoto

## Consulta Next.js (`site/AGENTS.md`)

Antes de criar código em `site/`, foram consultados:

| Doc instalado | Uso nesta fase |
| --- | --- |
| `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` | Boundary Server vs Client; validação fica no servidor |
| `node_modules/next/dist/docs/01-app/02-guides/data-security.md` | DAL / `server-only`; projeto **não** declara o pacote `server-only` — convenção documentada no contrato |

Nenhuma API de App Router foi alterada nesta fase.

## Dependências de imagem

| Pacote | Em `package.json`? | `npm ls` | Decisão |
| --- | --- | --- | --- |
| `sharp` | Não (transitivo via Next) | `next` → `sharp@0.34.5` | **Não usar** (Opção A) |
| `file-type` | Não | ausente | Não instalar |
| `image-size` | Não | ausente | Não instalar |

**Justificativa:** plano 4.0 recomenda Opção A (parsers internos). Sem nova dependência; sem importar transitivos.

## Contrato (`listing-photo-contract.ts`)

| Constante | Valor | Origem |
| --- | --- | --- |
| `LISTING_PHOTO_MAX_BYTES` | `5 * 1024 * 1024` (5 240 880) | Bucket `listing-images` (`5242880`) — **não** alterar bucket |
| `LISTING_PHOTO_ALLOWED_MIME_TYPES` | `image/jpeg`, `image/png`, `image/webp` | Bucket + plano 4.0 |
| Extensões canônicas | `jpg`, `png`, `webp` | Derivadas do conteúdo; path 4.1 aceita `jpg\|jpeg\|png\|webp` |
| `LISTING_PHOTO_MIN_WIDTH/HEIGHT` | **200 / 200** | **Lacuna 4.0** — escolha conservadora (ver abaixo) |
| `LISTING_PHOTO_MAX_WIDTH/HEIGHT` | **8000 / 8000** | **Lacuna 4.0** — escolha conservadora |
| `LISTING_PHOTO_MAX_PIXELS` | **36 000 000** | **Lacuna 4.0** — anti “pixel bomb” sem decode |
| `LISTING_PHOTO_ALT_TEXT_MAX_LENGTH` | 180 | Plano 4.0 §4 (reserva 4.3; não enforced aqui) |
| Max fotos / listing | **omitido** | Plano 4.0 §13: indefinido — não inventar |

### Lacunas do plano 4.0 e decisões locais (marcadas para revisão externa)

1. **Dimensões / pixels:** 4.0 §13–14 deixa aberto. Escolhido 200×200 mín., 8000×8000 máx., 36 MP máx. de pixels — adequado a catálogo de máquinas/imóveis, rejeita ícones/trackers, cobre câmeras modernas sem canvas absurdo. **Revisar antes de 4.3.**
2. **MIME ausente/vazio:** 4.0 não define explicitamente. Decisão: após `normalizeDeclaredMimeType`, `null` → **detectar só pelo conteúdo** (não rejeitar só por ausência). Declarado disallowed → `UNSUPPORTED_DECLARED_MIME` mesmo com conteúdo válido; allowed + mismatch → `MIME_MISMATCH`.
3. **Máx. de fotos:** continua indefinido; fora do contrato numérico.

## API (`validateListingPhoto`)

Entrada:

```ts
{ bytes: Uint8Array; declaredMimeType?: string | null; originalFileName?: string | null }
```

- Não depende de `File` apenas.
- `originalFileName` **nunca** decide MIME/extensão.
- Sucesso: `{ ok: true, photo: { mimeType, extension, sizeBytes, width, height } }`
- Falha: `{ ok: false, error: { code, message } }` — mensagens públicas seguras.

### Códigos de erro

`EMPTY_FILE`, `FILE_TOO_LARGE`, `UNSUPPORTED_DECLARED_MIME`, `UNSUPPORTED_CONTENT_TYPE`, `MIME_MISMATCH`, `INVALID_IMAGE`, `TRUNCATED_IMAGE`, `DIMENSIONS_TOO_SMALL`, `DIMENSIONS_TOO_LARGE`.

### Ordem de checagem (resumo)

1. vazio → `EMPTY_FILE`
2. `length > 5 MiB` → `FILE_TOO_LARGE` (**antes** de parse profundo)
3. MIME declarado normalizado disallowed → `UNSUPPORTED_DECLARED_MIME`
4. magic bytes → família; desconhecido → `UNSUPPORTED_CONTENT_TYPE`
5. parser estrutural de dimensões (loops/leituras limitados; sem OOB)
6. declarado allowed ≠ conteúdo → `MIME_MISMATCH`
7. dimensões / pixels → too small / too large
8. sucesso com MIME/extensão **do conteúdo**

### Normalização MIME

trim + lower + strip após `;`; alias `image/jpg` → `image/jpeg`.

## Parsers defensivos

| Formato | Assinatura | Dimensões | Rejeições |
| --- | --- | --- | --- |
| JPEG | `FF D8 FF…` | SOF0–3/5–7/9–11/13–15 | truncado, length &lt; 2, SOS sem SOF, width/height 0, loop de segmentos limitado |
| PNG | 8 bytes oficiais | IHDR length 13 + width/height BE | assinatura incompleta, IHDR errado, dims 0, truncado |
| WebP | `RIFF….WEBP` | VP8X / VP8L / VP8 (`VP8 `) keyframe | RIFF genérico, chunk sem dims, RIFF size inconsistente, truncado, dims inválidas, chunk/padding fora de `riffEnd` |

### WebP / RIFF (bound do container)

- `riffEnd = 8 + riffPayloadSize` (tamanho declarado LE do RIFF).
- A iteração de chunks **não** usa `bytes.length` como limite de leitura de headers/payloads: usa `min` estrutural (`riffEnd`, já validado `≤ bytes.length`).
- Bytes **trailing** após `riffEnd` são ignorados — **não** são tratados como chunks internos do WebP (um `VP8X`/`VP8 `/`VP8L` só no trailing é rejeitado).
- Padding ímpar de chunk não pode ultrapassar `riffEnd`.
- Cobertura oficial no runner: **VP8** (lossy), **VP8L**, **VP8X** (fixtures sintéticas mínimas).

A validação permanece **metadata estrutural mínima** (assinatura + dimensões declaradas no bitstream/container). **Não** há decode completo de pixels; aceitar um WebP estruturalmente coerente **não** garante que todo decoder decodifique o bitstream.

Polyglots complexos / ambíguos continuam risco residual da **Opção A** (parsers internos) — fora do escopo eliminar todos nesta fase.

### Itens adiados (futuro — não implementados aqui)

- Fixtures reais mínimas JPEG/PNG/WebP no repositório
- Pacote/`import` `server-only` (avaliar na integração **4.3**)
- Revisão de aliases MIME históricos (`image/pjpeg`, `image/x-png`, etc.)
- Substituição do runner experimental Node
- Decode/transcode com biblioteca consolidada (`sharp` etc.)

Sem: regex em binário, base64 do arquivo, decode de pixels, EXIF, alocação baseada em sizes não confiáveis além de bounds de leitura.

## Server-only

Convenção documentada no header dos módulos. Pacote `server-only` **não** instalado (projeto não o usa). Callers (futuros Server Actions 4.3) não devem importar de Client Components.

## Testes

| Item | Detalhe |
| --- | --- |
| Runner | `scripts/assert-image-validation.mjs` + hook mínimo `ts-ext-resolve-*` (extensões Node ESM) |
| Comando | `npm run test:image-validation` |
| Ambiente | sem Docker, Supabase, rede, secrets |
| Cobertura | gerais, JPEG, PNG, WebP (VP8 / VP8L / VP8X), RIFF bound, extensões, determinismo, fuzz seedado leve |
| Exit | não-zero em falha |

## Arquivos tocados

| Arquivo | Ação |
| --- | --- |
| `site/src/lib/media/listing-photo-contract.ts` | Criar |
| `site/src/lib/media/image-validation.ts` | Criar |
| `site/scripts/assert-image-validation.mjs` | Criar |
| `site/scripts/ts-ext-resolve-register.mjs` | Criar (loader mínimo) |
| `site/scripts/ts-ext-resolve-hooks.mjs` | Criar (loader mínimo) |
| `site/package.json` | Script `test:image-validation` |
| `docs/PART-5-2-BLOCK-4-PHASE-4-2-IMAGE-VALIDATION.md` | Criar |
| `docs/PROJECT-STAGES-OVERVIEW.md` | Atualizar status 4.1/4.2/4.3 |

## Relação com outras fases

| Fase | Relação |
| --- | --- |
| 4.1 | Intacta; path/MIME allowlist alinhados |
| 4.2 | Esta fase |
| 4.3 | Próxima — upload + compensação deve chamar `validateListingPhoto` |
| 4.4–4.6 | Pendentes; Bloco 4 **não** fechado |

## Riscos residuais

1. Parsers caseiros podem rejeitar edge cases raros de JPEG/WebP válidos — preferível a aceitar ambíguo.
2. Limites de dimensão/pixels ainda pendentes de aprovação de produto.
3. Ausência do pacote `server-only` depende de disciplina de import (mitigar em 4.3 se desejado).
4. Sem decode: metadados EXIF permanecem no bytes original (aceito na Opção A).
5. WebP aceito estruturalmente pode ainda falhar em decoders estritos; polyglots além do bound RIFF permanecem risco residual da Opção A.

## Próximo passo (não executado)

Fase **4.3** — upload server-side imutável + metadado/posição/capa com compensação, reutilizando este contrato.
