"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { HomeHeroSlide } from "@/lib/listings/home-hero";
import { HOME_HERO_LAYOUT_LABELS } from "@/lib/listings/home-hero-types";
import { heroScheduleStatusLabel } from "@/lib/listings/home-highlight-schedule";
import { HeroScheduleDateTimeField } from "@/components/admin/hero-schedule-datetime-field";
import {
  removeHeroSlotImageAction,
  saveHeroBannerAction,
  swapHeroBannerSlotsAction,
  uploadHeroSlotImageAction,
} from "@/app/admin/hero-actions";
import { CurrencyLabelInput } from "@/components/ui";

export function HeroSelectionPreview({
  slides,
  selectionAvailable,
}: {
  slides: HomeHeroSlide[];
  selectionAvailable: boolean;
}) {
  const router = useRouter();
  const [swapMessage, setSwapMessage] = useState<string | null>(null);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [swapPending, startSwapTransition] = useTransition();

  function runSwap() {
    setSwapMessage(null);
    setSwapError(null);
    startSwapTransition(async () => {
      const result = await swapHeroBannerSlotsAction();
      if (result.ok) {
        setSwapMessage(result.message ?? "Destaques trocados.");
        router.refresh();
      } else {
        setSwapError(result.message ?? "Não foi possível trocar os destaques.");
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-sm border border-line bg-paper-elevated">
      {!selectionAvailable ? (
        <div
          role="status"
          className="border-b border-line bg-warning-soft px-4 py-3 sm:px-5"
        >
          <p className="text-sm font-semibold text-ink">Indisponível</p>
          <p className="mt-0.5 text-sm text-ink-muted">
            A edição dos destaques não está disponível neste momento.
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-b border-line px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <p className="text-sm text-ink-muted">
          Destaque 1 abre primeiro na Home.
        </p>
        <button
          type="button"
          disabled={!selectionAvailable || swapPending}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm border border-line bg-paper px-4 text-sm font-medium text-ink disabled:opacity-60"
          onClick={runSwap}
        >
          {swapPending ? "Trocando…" : "Trocar os dois"}
        </button>
      </div>
      {swapMessage ? (
        <p
          className="border-b border-line px-3 py-2 text-sm text-success sm:px-5"
          role="status"
        >
          {swapMessage}
        </p>
      ) : null}
      {swapError ? (
        <p
          className="border-b border-line px-3 py-2 text-sm text-danger sm:px-5"
          role="alert"
        >
          {swapError}
        </p>
      ) : null}

      <div className="grid gap-4 p-3 sm:gap-5 sm:p-5 lg:grid-cols-2">
        {[0, 1].map((index) => {
          const slot = (index + 1) as 1 | 2;
          const slide = slides.find((s) => s.slot === slot) ?? slides[index];
          return (
            <HeroBannerEditor
              key={slot}
              slot={slot}
              slide={slide}
              selectionAvailable={selectionAvailable}
              swapLocked={swapPending}
            />
          );
        })}
      </div>
    </section>
  );
}

function HeroBannerEditor({
  slot,
  slide,
  selectionAvailable,
  swapLocked,
}: {
  slot: 1 | 2;
  slide: HomeHeroSlide | undefined;
  selectionAvailable: boolean;
  swapLocked: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = pending || swapLocked;
  const [ctaEnabled, setCtaEnabled] = useState(Boolean(slide?.ctaEnabled));
  const [ctaKind, setCtaKind] = useState<"url" | "company_whatsapp">(
    slide?.ctaKind === "company_whatsapp" ? "company_whatsapp" : "url",
  );
  const [scheduleEnabled, setScheduleEnabled] = useState(
    Boolean(slide?.startsAt || slide?.endsAt),
  );

  function run(action: () => Promise<{ ok: boolean; message?: string }>) {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setMessage(result.message ?? "Salvo.");
        router.refresh();
      } else {
        setError(result.message ?? "Não foi possível salvar.");
      }
    });
  }

  const statusLabel = !slide?.isActive
    ? "Desativado"
    : slide
      ? heroScheduleStatusLabel(slide.scheduleStatus)
      : "Sem dados";

  const slotCaption = slot === 1 ? "Destaque 1" : "Destaque 2";

  return (
    <div className="overflow-hidden rounded-sm border border-line bg-paper">
      <div className="border-b border-line px-3 py-2.5 sm:px-4 sm:py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
          {slotCaption}
        </p>
        <p className="mt-1 text-base font-semibold text-ink">
          {slide?.title?.trim() || "Banner promocional"}
        </p>
        <p className="mt-0.5 text-xs text-ink-muted">{statusLabel}</p>
      </div>

      <div className="relative aspect-[16/9] bg-line/30">
        {slide?.imageUrl ? (
          <Image
            src={slide.imageUrl}
            alt={slide.imageAlt}
            fill
            className="object-cover"
            sizes="(max-width: 1024px) 100vw, 50vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-ink-muted">
            Sem imagem
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-3 sm:px-4">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label={`Arquivo de imagem do destaque ${slot}`}
          disabled={!selectionAvailable || busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const formData = new FormData();
            formData.set("file", file);
            run(() => uploadHeroSlotImageAction(slot, formData));
            event.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={!selectionAvailable || busy}
          className="inline-flex min-h-11 items-center justify-center rounded-sm border border-line px-3 text-sm font-medium text-ink disabled:opacity-60"
          onClick={() => fileRef.current?.click()}
        >
          Trocar imagem
        </button>
        <button
          type="button"
          disabled={
            !selectionAvailable || busy || !slide?.hasOwnHighlightImage
          }
          className="inline-flex min-h-11 items-center justify-center rounded-sm border border-line px-3 text-sm font-medium text-ink disabled:opacity-60"
          onClick={() => run(() => removeHeroSlotImageAction({ slot }))}
        >
          Remover imagem
        </button>
      </div>

      <form
        className="flex flex-col gap-3 px-3 py-3 sm:px-4 sm:py-4"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          formData.set("slot", String(slot));
          formData.set("ctaEnabled", ctaEnabled ? "true" : "false");
          formData.set("ctaKind", ctaKind);
          formData.set("scheduleEnabled", scheduleEnabled ? "true" : "false");
          if (!scheduleEnabled) {
            formData.set("startsAt", "");
            formData.set("endsAt", "");
          }
          run(() => saveHeroBannerAction(formData));
        }}
      >
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            name="isActive"
            value="true"
            defaultChecked={slide?.isActive ?? false}
            disabled={!selectionAvailable || busy}
            className="size-4"
          />
          Slot ativo
        </label>

        <label className="block text-sm text-ink">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Layout
          </span>
          <select
            name="layout"
            defaultValue={
              slide?.layout ?? (slot === 1 ? "left_content" : "right_content")
            }
            disabled={!selectionAvailable || busy}
            className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
          >
            {Object.entries(HOME_HERO_LAYOUT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <div className="border-t border-line pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Textos no hero (de cima para baixo)
          </p>
          <div className="flex flex-col gap-3">
            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Texto 1 — linha de cima
              </span>
              <input
                name="eyebrow"
                defaultValue={slide?.eyebrow ?? ""}
                maxLength={80}
                disabled={!selectionAvailable || busy}
                className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
                placeholder="Ex.: Disponível"
              />
            </label>

            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Texto 2 — título
              </span>
              <input
                name="title"
                defaultValue={slide?.title ?? ""}
                maxLength={120}
                disabled={!selectionAvailable || busy}
                className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
                placeholder="Ex.: Fazenda"
              />
            </label>

            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Texto 3 — complementar
              </span>
              <input
                name="body"
                defaultValue={slide?.body ?? ""}
                maxLength={280}
                disabled={!selectionAvailable || busy}
                className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
                placeholder="Ex.: 55 hectares"
              />
            </label>

            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Texto 4 — preço
              </span>
              <CurrencyLabelInput
                name="priceLabel"
                defaultValue={slide?.price ?? ""}
                disabled={!selectionAvailable || busy}
                placeholder="R$ 0,00"
                className="rounded-sm bg-white shadow-none"
              />
            </label>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={ctaEnabled}
            disabled={!selectionAvailable || busy}
            className="size-4"
            onChange={(e) => setCtaEnabled(e.target.checked)}
          />
          Exibir botão
        </label>

        {ctaEnabled ? (
          <>
            <label className="block text-sm text-ink">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                Texto do botão
              </span>
              <input
                name="ctaLabel"
                defaultValue={slide?.ctaLabel ?? "Saiba mais"}
                maxLength={40}
                disabled={!selectionAvailable || busy}
                className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
              />
            </label>

            <fieldset className="text-sm text-ink">
              <legend className="mb-1 text-xs font-medium text-ink-muted">
                Destino do botão
              </legend>
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="ctaKindUi"
                    checked={ctaKind === "url"}
                    onChange={() => setCtaKind("url")}
                    disabled={!selectionAvailable || busy}
                  />
                  URL
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="ctaKindUi"
                    checked={ctaKind === "company_whatsapp"}
                    onChange={() => setCtaKind("company_whatsapp")}
                    disabled={!selectionAvailable || busy}
                  />
                  WhatsApp da empresa
                </label>
              </div>
            </fieldset>

            {ctaKind === "url" ? (
              <label className="block text-sm text-ink">
                <span className="mb-1 block text-xs font-medium text-ink-muted">
                  URL de destino
                </span>
                <input
                  name="ctaUrl"
                  defaultValue={
                    slide?.ctaKind === "url" && slide.href ? slide.href : ""
                  }
                  maxLength={2048}
                  disabled={!selectionAvailable || busy}
                  className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
                  placeholder="/maquinas/... ou https://..."
                />
              </label>
            ) : null}
          </>
        ) : null}

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={scheduleEnabled}
            disabled={!selectionAvailable || busy}
            className="size-4"
            onChange={(e) => setScheduleEnabled(e.target.checked)}
          />
          Definir vigência
        </label>

        {scheduleEnabled ? (
          <div className="space-y-3 rounded-sm border border-line px-3 py-3">
            <HeroScheduleDateTimeField
              name="startsAt"
              label="Início"
              defaultIso={slide?.startsAt}
              disabled={!selectionAvailable || busy}
            />
            <HeroScheduleDateTimeField
              name="endsAt"
              label="Fim"
              defaultIso={slide?.endsAt}
              disabled={!selectionAvailable || busy}
            />
          </div>
        ) : null}

        <label className="block text-sm text-ink">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Texto alternativo da imagem
          </span>
          <input
            name="altText"
            defaultValue={slide?.highlightAltText ?? ""}
            maxLength={180}
            disabled={!selectionAvailable || busy}
            className="min-h-11 w-full rounded-sm border border-line bg-white px-3 text-sm"
          />
        </label>

        <button
          type="submit"
          disabled={!selectionAvailable || busy}
          className="inline-flex min-h-11 items-center justify-center rounded-sm bg-ink px-4 text-sm font-medium text-paper disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar destaque"}
        </button>

        {message ? (
          <p className="text-sm text-success" role="status">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
