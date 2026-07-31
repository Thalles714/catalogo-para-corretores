"use client";

import { useState } from "react";
import {
  Button,
  ButtonSweep,
  buttonSweepClassName,
  Card,
  CardActions,
  CardBody,
  CardMedia,
  CardMeta,
  CardPrice,
  CardSkeleton,
  CardTitle,
  CategoryBadge,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FieldError,
  FieldHelper,
  FieldLabel,
  FieldSuccess,
  FilterBar,
  Input,
  LoadingState,
  Select,
  StatusBadge,
  SuccessState,
  Textarea,
  WhatsAppButton,
  type FilterChip,
} from "@/components/ui";
import { HeroTerritoryGraphic } from "@/components/home/hero-territory-graphic";
import { InteractiveHeroMedia } from "@/components/home/interactive-hero-media";

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className="flex flex-col gap-5 rounded-lg border border-line/80 bg-paper-elevated/60 p-5 sm:p-6"
      aria-labelledby={id}
    >
      <header className="flex flex-col gap-1.5 border-b border-line pb-4">
        <h2 id={id} className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h2>
        <p className="max-w-2xl text-sm text-ink-muted">{description}</p>
      </header>
      {children}
    </section>
  );
}

export function DesignSystemDemo() {
  const [dialogDefaultOpen, setDialogDefaultOpen] = useState(false);
  const [dialogDangerOpen, setDialogDangerOpen] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(
    "Informe um e-mail válido.",
  );
  const [emailSuccess, setEmailSuccess] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterChip[]>([
    { id: "cat", label: "Tratores" },
    { id: "city", label: "Teresina" },
  ]);

  return (
    <div className="flex flex-col gap-10 pb-20 sm:gap-12">
      <Section
        id="ds-brand"
        title="Marca"
        description="Logos locais. Arte visual: Piauí Tratores. Nome público do site: Imóveis Rurais PI (Corretor Exemplo)."
      >
        <div className="grid gap-6 md:grid-cols-2">
          <figure className="rounded-lg border border-line bg-ink p-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-color.png"
              alt="Logo colorida — arte Piauí Tratores"
              className="mx-auto h-auto w-full max-w-sm"
            />
            <figcaption className="mt-3 text-center text-xs text-white/70">
              logo-color.png · fundo escuro
            </figcaption>
          </figure>
          <figure className="rounded-lg border border-line bg-paper p-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-mono.png"
              alt="Logo monocromática — arte Piauí Tratores"
              className="mx-auto h-auto w-full max-w-sm bg-ink p-4"
            />
            <figcaption className="mt-3 text-center text-xs text-ink-muted">
              logo-mono.png
            </figcaption>
          </figure>
        </div>
      </Section>

      <Section
        id="ds-colors"
        title="Cores"
        description="Tokens semânticos mapeados a utilitários Tailwind (bg-brand-green, text-ink, …)."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[
            ["Ink", "bg-ink text-white"],
            ["Ink muted", "bg-ink-muted text-white"],
            ["Paper", "bg-paper text-ink border border-line"],
            ["Elevated", "bg-paper-elevated text-ink border border-line"],
            ["Brand green", "bg-brand-green text-white"],
            ["Brand orange", "bg-brand-orange text-ink"],
            ["Machine soft", "bg-machine-soft text-machine"],
            ["Rural soft", "bg-rural-soft text-rural"],
            ["Success", "bg-success text-white"],
            ["Warning", "bg-warning text-white"],
            ["Danger", "bg-danger text-white"],
            ["Line", "bg-line text-ink"],
          ].map(([name, cls]) => (
            <div
              key={name}
              className={`flex h-24 flex-col justify-end rounded-md p-3 text-sm font-medium ${cls}`}
            >
              {name}
            </div>
          ))}
        </div>
      </Section>

      <Section
        id="ds-type"
        title="Tipografia"
        description="Inter para todo o site — títulos e corpo."
      >
        <div className="flex flex-col gap-4">
          <p className="ds-display">Display — Inter</p>
          <h1>Heading 1 — hierarquia clara</h1>
          <h2>Heading 2 — seções</h2>
          <h3>Heading 3 — blocos</h3>
          <p>
            Corpo Figtree: texto para leigo, mobile-first, com boa legibilidade e
            contraste AA nos tons essenciais.
          </p>
          <p className="text-sm text-ink-muted">
            Texto secundário / metadados / legendas.
          </p>
          <a href="#ds-type">Link de exemplo</a>
        </div>
      </Section>

      <Section
        id="ds-tokens"
        title="Espaço, forma e motion"
        description="Escala auxiliar para consistência visual — não é landing."
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="ds-label mb-3 text-ink-muted">Espaçamento</p>
            <div className="flex flex-col gap-2">
              {[4, 8, 12, 16, 24, 32].map((n) => (
                <div key={n} className="flex items-center gap-3">
                  <div
                    className="h-3 rounded-sm bg-brand-green"
                    style={{ width: n }}
                  />
                  <span className="text-xs text-ink-muted">{n}px</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="ds-label mb-3 text-ink-muted">Radius</p>
            <div className="flex flex-wrap gap-3">
              <div className="size-12 rounded-sm border border-line bg-paper" />
              <div className="size-12 rounded-md border border-line bg-paper" />
              <div className="size-12 rounded-lg border border-line bg-paper" />
            </div>
          </div>
          <div>
            <p className="ds-label mb-3 text-ink-muted">Sombras</p>
            <div className="flex flex-col gap-4">
              <div className="h-12 rounded-md bg-paper-elevated shadow-sm" />
              <div className="h-12 rounded-md bg-paper-elevated shadow-md" />
            </div>
          </div>
          <div>
            <p className="ds-label mb-3 text-ink-muted">Motion 2.1B</p>
            <button
              type="button"
              className="min-h-11 rounded-md bg-brand-green px-4 text-sm font-semibold text-white transition-[transform,background-color] duration-[var(--motion-base)] ease-[var(--ease-standard)] hover:bg-brand-green-hover hover:scale-[var(--motion-hover-scale)] active:scale-[0.99] motion-reduce:transition-none motion-reduce:hover:scale-100"
            >
              Hover / active
            </button>
            <ul className="mt-3 space-y-1 text-xs text-ink-muted">
              <li>fast {`150ms`} · base {`220ms`} · enter {`420ms`}</li>
              <li>distance 16px · stagger 60ms · scale 1.02</li>
              <li>prefers-reduced-motion respeitado</li>
            </ul>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="relative h-24 overflow-hidden rounded-md graphic-field" />
          <div className="relative h-24 overflow-hidden rounded-md graphic-machine" />
          <div className="relative h-24 overflow-hidden rounded-md graphic-rural" />
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          Placeholders gráficos (field / machine / rural) — sem stock ou IA.
        </p>
      </Section>

      <Section
        id="ds-buttons"
        title="Botões"
        description="Primary = ação institucional. WhatsApp = conversão (soft + ícone). Ghost mantém alvo ≥ 44px."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" loading>
            Loading
          </Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
          <WhatsAppButton source="design-system" />
          <WhatsAppButton source="design-system" size="sm" hideIcon>
            Compacto
          </WhatsAppButton>
        </div>
      </Section>

      <Section
        id="ds-button-sweep"
        title="ButtonSweep"
        description="Preenchimento horizontal (transform) nos CTAs de ação — entrada 640ms / saída 500ms. Hover, focus-visible e reduced-motion (troca de fundo sem deslocamento)."
      >
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <ButtonSweep href="/fazendas-sitios" variant="orange">
              Ver anúncio
            </ButtonSweep>
            <ButtonSweep href="/fazendas-sitios" variant="ink">
              Ver detalhes
            </ButtonSweep>
            <ButtonSweep
              href="/fazendas-sitios"
              variant="outline"
              className="text-ink"
            >
              Outline
            </ButtonSweep>
            <ButtonSweep href="/fazendas-sitios" variant="orange" size="lg">
              Explorar oportunidades
            </ButtonSweep>
            <span
              className={buttonSweepClassName({
                variant: "orange",
                className: "pointer-events-none opacity-50",
              })}
              aria-disabled="true"
            >
              <span className="btn-sweep__fill" aria-hidden />
              <span className="btn-sweep__label relative z-[1]">Disabled</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <WhatsAppButton source="design-system-sweep" />
            <WhatsAppButton
              source="design-system-sweep"
              variant="orange"
              size="lg"
            >
              CTA final
            </WhatsAppButton>
          </div>
          <div className="rounded-md bg-ink p-6">
            <p className="ds-label mb-3 text-white/50">Sobre ink</p>
            <div className="flex flex-wrap gap-3">
              <ButtonSweep href="/fazendas-sitios" variant="orange">
                Laranja
              </ButtonSweep>
              <ButtonSweep
                href="/fazendas-sitios"
                variant="outline"
                className="border-white text-white"
              >
                Outline paper
              </ButtonSweep>
              <WhatsAppButton
                source="design-system-sweep-dark"
                variant="outline"
                className="border-white bg-white/10 text-white"
              />
            </div>
          </div>
        </div>
      </Section>

      <Section
        id="ds-hero-media"
        title="Mídia interativa (demo DS)"
        description="Stage isolado no Design System — não é carregado na Home pública (Parte 2.3D). Touch e prefers-reduced-motion ficam estáticos. Sem assets CoffeeTech."
      >
        <div className="mx-auto w-full max-w-sm">
          <InteractiveHeroMedia
            className="aspect-[4/5] w-full"
            label="Demonstração do stage de mídia do hero"
          >
            <HeroTerritoryGraphic />
          </InteractiveHeroMedia>
        </div>
      </Section>

      <Section
        id="ds-badges"
        title="Badges"
        description="Categoria e status sem abreviações confusas; contraste AA nas variantes essenciais."
      >
        <div className="flex flex-wrap gap-2">
          <CategoryBadge listingType="machine" />
          <CategoryBadge listingType="rural_property" />
          <StatusBadge status="available" />
          <StatusBadge status="reserved" />
          <StatusBadge status="sold" />
          <StatusBadge status="featured" />
          <StatusBadge status="draft" />
          <StatusBadge status="archived" />
        </div>
      </Section>

      <Section
        id="ds-cards"
        title="Cards de anúncio"
        description="Imagem local ~45–55% da altura; preço com hierarquia; CTAs na base; variantes sem imagem, vendida e skeleton."
      >
        <div className="grid items-stretch gap-5 sm:grid-cols-2">
          <Card variant="machine">
            <CardMedia
              src="/demo/machine-tractor.svg"
              alt="Trator John Deere 6110J em área rural"
            >
              <div className="absolute left-3 top-3 z-10">
                <StatusBadge status="available" />
              </div>
            </CardMedia>
            <CardBody>
              <CategoryBadge listingType="machine" />
              <CardTitle>Trator John Deere 6110J</CardTitle>
              <CardMeta>
                <span>Ano 2018</span>
                <span>110 cv</span>
                <span className="col-span-2 sm:col-span-1">Teresina, PI</span>
              </CardMeta>
              <CardPrice />
              <CardActions>
                <ButtonSweep href="/fazendas-sitios" size="sm" variant="ink">
                  Ver detalhes
                </ButtonSweep>
                <WhatsAppButton
                  size="sm"
                  source="design-system-card"
                  listing={{
                    title: "Trator John Deere 6110J",
                    listingType: "machine",
                    slug: "demo-john-deere-6110j",
                  }}
                />
              </CardActions>
            </CardBody>
          </Card>

          <Card variant="rural-property">
            <CardMedia
              src="/demo/rural-farm.svg"
              alt="Fazenda produtiva com pasto e sede"
            >
              <div className="absolute left-3 top-3 z-10">
                <StatusBadge status="reserved" />
              </div>
            </CardMedia>
            <CardBody>
              <CategoryBadge listingType="rural_property" />
              <CardTitle>Fazenda produtiva com 120 hectares</CardTitle>
              <CardMeta>
                <span>120 ha</span>
                <span>Oeiras, PI</span>
              </CardMeta>
              <CardPrice />
              <CardActions>
                <ButtonSweep href="/fazendas-sitios" size="sm" variant="ink">
                  Ver detalhes
                </ButtonSweep>
                <WhatsAppButton
                  size="sm"
                  source="design-system-card"
                  listing={{
                    title: "Fazenda produtiva com 120 hectares",
                    listingType: "rural_property",
                    slug: "demo-fazenda-120ha",
                  }}
                />
              </CardActions>
            </CardBody>
          </Card>

          <Card variant="machine">
            <CardMedia className="flex items-center justify-center bg-machine-soft text-sm text-machine">
              <span className="px-4 text-center">Sem imagem disponível</span>
              <div className="absolute left-3 top-3 z-10">
                <StatusBadge status="featured" />
              </div>
            </CardMedia>
            <CardBody>
              <CategoryBadge listingType="machine" />
              <CardTitle>Colheitadeira — variante sem foto</CardTitle>
              <CardMeta>
                <span>Ano 2016</span>
                <span>Picos, PI</span>
              </CardMeta>
              <CardPrice />
              <CardActions>
                <ButtonSweep href="/fazendas-sitios" size="sm" variant="ink">
                  Ver detalhes
                </ButtonSweep>
              </CardActions>
            </CardBody>
          </Card>

          <Card variant="rural-property">
            <CardMedia
              src="/demo/rural-farm.svg"
              alt="Imóvel rural já vendido"
              soldOverlay
            >
              <div className="absolute left-3 top-3 z-10">
                <StatusBadge status="sold" />
              </div>
            </CardMedia>
            <CardBody>
              <CategoryBadge listingType="rural_property" />
              <CardTitle>Sítio próximo a rodovia — vendido</CardTitle>
              <CardMeta>
                <span>28 ha</span>
                <span>Campo Maior, PI</span>
              </CardMeta>
              <CardPrice className="text-ink-muted line-through">
                Consulte o valor
              </CardPrice>
              <CardActions>
                <Button size="sm" variant="ghost" disabled>
                  Indisponível
                </Button>
              </CardActions>
            </CardBody>
          </Card>
        </div>

        <div className="mt-2">
          <p className="ds-label mb-3 text-ink-muted">Skeleton</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      </Section>

      <Section
        id="ds-forms"
        title="Formulários"
        description="Erro, helper, sucesso (com ícone), disabled e checkbox customizado."
      >
        <div className="grid max-w-xl gap-5">
          <div>
            <FieldLabel htmlFor="ds-email">E-mail</FieldLabel>
            <Input
              id="ds-email"
              type="email"
              invalid={Boolean(emailError)}
              aria-describedby={
                emailError
                  ? "ds-email-error"
                  : emailSuccess
                    ? "ds-email-success"
                    : "ds-email-help"
              }
              defaultValue="contato@"
              onChange={(e) => {
                const v = e.target.value.trim();
                if (v.includes("@") && v.includes(".")) {
                  setEmailError(null);
                  setEmailSuccess(true);
                } else {
                  setEmailSuccess(false);
                  setEmailError("Informe um e-mail válido.");
                }
              }}
            />
            <FieldHelper id="ds-email-help">
              Usamos este e-mail só para retorno do atendimento.
            </FieldHelper>
            <FieldError id="ds-email-error">{emailError}</FieldError>
            {emailSuccess && !emailError ? (
              <FieldSuccess id="ds-email-success">
                E-mail com formato válido.
              </FieldSuccess>
            ) : null}
          </div>
          <div>
            <FieldLabel htmlFor="ds-email-ok">E-mail (exemplo válido)</FieldLabel>
            <Input
              id="ds-email-ok"
              type="email"
              defaultValue="contato@exemplo.com"
              aria-describedby="ds-email-ok-success"
              readOnly
            />
            <FieldSuccess id="ds-email-ok-success">
              Pronto para envio.
            </FieldSuccess>
          </div>
          <div>
            <FieldLabel htmlFor="ds-city">Cidade</FieldLabel>
            <Select id="ds-city" defaultValue="teresina">
              <option value="teresina">Teresina</option>
              <option value="picos">Picos</option>
              <option value="parnaiba">Parnaíba</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="ds-disabled">Telefone (desabilitado)</FieldLabel>
            <Input
              id="ds-disabled"
              type="tel"
              defaultValue="(86) 99999-0000"
              disabled
            />
            <FieldHelper>Campo bloqueado nesta demonstração.</FieldHelper>
          </div>
          <div>
            <FieldLabel htmlFor="ds-notes" optional>
              Observações
            </FieldLabel>
            <Textarea
              id="ds-notes"
              placeholder="Detalhes do atendimento…"
              defaultValue="Cliente prefere contato após as 14h."
            />
          </div>
          <Checkbox name="featured" label="Destacar no catálogo" defaultChecked />
          <Checkbox name="terms" label="Aceito o contato via WhatsApp" />
        </div>
      </Section>

      <Section
        id="ds-filters"
        title="Filtros híbridos"
        description="Nível 1 = tabs underline (catálogo). Nível 2 = FilterBar flat sem sombra de widget."
      >
        <nav aria-label="Demo categorias" className="mb-4 overflow-x-auto">
          <ul className="flex min-w-max gap-1 border-b border-line pb-px">
            {["Todas", "Tratores", "Implementos"].map((label, i) => (
              <li key={label}>
                <span
                  className={
                    i === 0
                      ? "inline-flex min-h-11 items-center border-b-2 border-brand-green px-3 text-sm font-medium text-brand-green"
                      : "inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium text-ink-muted"
                  }
                >
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </nav>
        <FilterBar
          appearance="flat"
          defaultExpanded
          activeFilters={activeFilters}
          onRemoveFilter={(id) =>
            setActiveFilters((prev) => prev.filter((c) => c.id !== id))
          }
          onReset={() => setActiveFilters([])}
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <div>
            <FieldLabel htmlFor="f-cat">Categoria</FieldLabel>
            <Select id="f-cat" defaultValue="tratores">
              <option value="">Todas</option>
              <option value="tratores">Tratores</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="f-brand">Marca</FieldLabel>
            <Select id="f-brand" defaultValue="">
              <option value="">Todas</option>
              <option value="jd">John Deere</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="f-status">Status</FieldLabel>
            <Select id="f-status" defaultValue="">
              <option value="">Todos</option>
              <option value="available">Disponível</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="f-year">Ano mín.</FieldLabel>
            <Input id="f-year" type="number" placeholder="2015" />
          </div>
        </FilterBar>
      </Section>

      <Section
        id="ds-states"
        title="Estados"
        description="Empty, loading (skeletons), error e success com ícone e CTA."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <EmptyState
            title="Nenhum anúncio encontrado"
            description="Ajuste os filtros ou fale conosco no WhatsApp."
            action={
              <WhatsAppButton size="sm" source="design-system-empty">
                Falar no WhatsApp
              </WhatsAppButton>
            }
          />
          <ErrorState
            description="Não foi possível carregar a listagem. Verifique a conexão e tente de novo."
            onRetry={() => undefined}
          />
          <SuccessState
            title="Anúncio publicado"
            description="O item já aparece nos catálogos públicos."
            action={
              <ButtonSweep href="/fazendas-sitios" size="sm" variant="orange">
                Ver anúncio
              </ButtonSweep>
            }
          />
          <div className="rounded-lg border border-line bg-paper p-4">
            <p className="ds-label mb-3 text-ink-muted">Loading</p>
            <LoadingState count={1} />
          </div>
        </div>
      </Section>

      <Section
        id="ds-dialog"
        title="Dialog de confirmação"
        description="Variante padrão e destrutiva. Foco inicial em Cancelar; Escape fecha; scroll de fundo bloqueado pelo dialog nativo."
      >
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() => setDialogDefaultOpen(true)}
          >
            Abrir (padrão)
          </Button>
          <Button variant="danger" onClick={() => setDialogDangerOpen(true)}>
            Abrir (destrutivo)
          </Button>
        </div>
        <ConfirmDialog
          open={dialogDefaultOpen}
          title="Arquivar anúncio?"
          description="O anúncio sai dos catálogos públicos. Você pode republicar depois."
          confirmLabel="Arquivar"
          tone="default"
          onCancel={() => setDialogDefaultOpen(false)}
          onConfirm={() => setDialogDefaultOpen(false)}
        />
        <ConfirmDialog
          open={dialogDangerOpen}
          title="Excluir este anúncio?"
          description="Esta ação removerá o item do catálogo e não poderá ser desfeita."
          confirmLabel="Excluir"
          tone="danger"
          onCancel={() => setDialogDangerOpen(false)}
          onConfirm={() => setDialogDangerOpen(false)}
        />
      </Section>
    </div>
  );
}
