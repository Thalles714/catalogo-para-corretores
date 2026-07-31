"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteListingAction,
  saveListingAction,
  transitionListingAction,
  type ListingFormPayload,
} from "@/app/admin/listing-actions";
import { CurrencyCentsInput } from "@/components/ui";
import {
  ListingMediaManager,
  type ListingMediaManagerPhoto,
} from "@/components/admin/listing-media-manager";
import {
  LISTING_VERSION_CONFLICT_HINT,
  LISTING_VERSION_CONFLICT_TITLE,
} from "@/lib/listings/listing-version-conflict";
import { getListingReviewMissing } from "@/lib/admin/listing-form-validation";
import {
  formatWhatsAppDisplay,
  isValidWhatsAppDigits,
  normalizeWhatsAppDigits,
  resolveEffectiveWhatsAppDigits,
} from "@/lib/contact/whatsapp-digits";
import {
  getListingPublishMediaReadiness,
  listingPublishMediaStatusLabel,
} from "@/lib/media/listing-publication-readiness";
import type { CommercialStatus, PublicationStatus } from "@/types/database";

type Option = { id: string; name: string };
type Initial = ListingFormPayload & {
  version: number;
  publicationStatus: PublicationStatus;
  commercialStatus: CommercialStatus;
};

/**
 * Option B — dedicated "Fotos" step between Contato and Revisar.
 * Elderly/mobile: explicit step reduces forgotten photos; gallery gets full width;
 * form autosave stays independent of media mutations (Block 3 version vs media FOR UPDATE).
 */
const steps = ["Informações principais", "Características", "Contato", "Fotos", "Revisar e salvar"];
const REVIEW_STEP = 4;
const ruralTypes = { farm: "Fazenda", homestead: "Sítio", smallholding: "Chácara", other: "Outro" } as const;
const machineConditions = { used: "Usado", refurbished: "Seminovo", like_new: "Novo" } as const;
const publicationStatuses = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" } as const;
const commercialStatuses = { available: "Disponível", reserved: "Reservado", sold: "Vendido" } as const;

function digits(value: string) {
  return normalizeWhatsAppDigits(value).slice(0, 15);
}

function optional(value: string | number | null | undefined) {
  return value === null || value === undefined || value === "" ? "Não informado" : String(value);
}

function price(value: number | null, onRequest: boolean) {
  if (onRequest) return "Consulte o valor";
  return value === null ? "Não informado" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value / 100);
}

function discountReview(priceCents: number | null, discountCents: number, onRequest: boolean) {
  if (onRequest || priceCents === null || !discountCents) return "Sem desconto";
  if (discountCents >= priceCents) return "Desconto inválido";
  const percent = Math.round((discountCents / priceCents) * 100);
  const current = priceCents - discountCents;
  return `${price(discountCents, false)} (−${percent}%) → ${price(current, false)}`;
}

function whatsapp(value: string) {
  return formatWhatsAppDisplay(value) || value;
}

function ReviewPair({ label, value, fullWidth = false }: { label: string; value: string; fullWidth?: boolean }) {
  return <div className={fullWidth ? "sm:col-span-2" : undefined}>
    <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</dt>
    <dd className="mt-1 whitespace-pre-wrap text-sm text-ink">{value}</dd>
  </div>;
}

export function ListingForm({
  initial,
  categories,
  brands,
  initialPhotos = [],
  photoMaxCount,
  companyWhatsAppDigits = null,
  companyWhatsAppDisplay = "",
}: {
  initial: Initial;
  categories: Option[];
  brands: Option[];
  initialPhotos?: ListingMediaManagerPhoto[];
  photoMaxCount: number;
  companyWhatsAppDigits?: string | null;
  companyWhatsAppDisplay?: string;
}) {
  const router = useRouter();
  const [data, setData] = useState({
    ...initial,
    discountCents: initial.discountCents ?? 0,
  });
  const [useCustomContact, setUseCustomContact] = useState(
    Boolean(initial.contactOverrideWhatsappDigits),
  );
  /** Digits kept while custom is on; not written when inheriting. */
  const [customDigitsDraft, setCustomDigitsDraft] = useState(
    initial.contactOverrideWhatsappDigits ?? "",
  );
  /** Confirmed gallery snapshot elevated from ListingMediaManager (A1). */
  const [currentPhotos, setCurrentPhotos] = useState(initialPhotos);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<"pending" | "saved" | "saving" | "error" | "conflict">("saved");
  const [conflict, setConflict] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [publishPending, setPublishPending] = useState(false);
  const [publishMessage, setPublishMessage] = useState("");
  const previousPrice = useRef<number | null>(initial.priceCents);
  const previousDiscount = useRef<number>(initial.discountCents ?? 0);
  const dataRef = useRef(data);
  const saveTimeout = useRef<number | null>(null);
  const saveInFlight = useRef<Promise<boolean> | null>(null);
  const snapshot = (value: Initial) => JSON.stringify({ ...value, expectedVersion: value.version });
  const lastSaved = useRef(snapshot(initial));
  const coverPhoto =
    currentPhotos.find((photo) => photo.isCover) ?? currentPhotos[0] ?? null;
  const coverReviewLabel = coverPhoto
    ? coverPhoto.altText.trim() || `posição ${coverPhoto.position + 1}`
    : null;
  const photosReviewText =
    currentPhotos.length === 0
      ? "Nenhuma foto cadastrada ainda. Volte à etapa Fotos para adicionar."
      : coverReviewLabel
        ? `${currentPhotos.length} foto(s). Capa: ${coverReviewLabel}.`
        : `${currentPhotos.length} foto(s).`;
  const mediaReadiness = getListingPublishMediaReadiness(currentPhotos);
  const mediaStatusLabel = listingPublishMediaStatusLabel(mediaReadiness);

  const save = async (intent: "autosave" | "save"): Promise<boolean> => {
    if (saveTimeout.current !== null) {
      window.clearTimeout(saveTimeout.current);
      saveTimeout.current = null;
    }
    if (saveInFlight.current) {
      const priorSaveSucceeded = await saveInFlight.current;
      return priorSaveSucceeded ? save(intent) : false;
    }
    const current = dataRef.current;
    const currentSnapshot = snapshot(current);
    if (intent === "autosave" && currentSnapshot === lastSaved.current) return true;
    setStatus("saving");
    const request = (async () => {
      const result = await saveListingAction({ ...current, expectedVersion: current.version, intent });
      if (!result.ok) {
        setConflict(result.reason === "conflict");
        setStatus(result.reason === "conflict" ? "conflict" : "error");
        setSaveMessage(result.message);
        return false;
      }
      const saved = { ...current, version: result.version ?? current.version };
      lastSaved.current = snapshot(saved);
      const next = { ...dataRef.current, version: saved.version };
      dataRef.current = next;
      setData(next);
      setStatus(snapshot(next) === lastSaved.current ? "saved" : "pending");
      setSaveMessage("");
      return true;
    })();
    saveInFlight.current = request;
    try {
      return await request;
    } finally {
      saveInFlight.current = null;
    }
  };

  useEffect(() => {
    if (snapshot(data) === lastSaved.current) return;
    saveTimeout.current = window.setTimeout(() => { void save("autosave"); }, 900);
    return () => {
      if (saveTimeout.current !== null) window.clearTimeout(saveTimeout.current);
    };
    // Deliberately reacts to the serialized payload, not individual keystrokes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const baseInput = "mt-1 min-h-11 w-full rounded-sm border border-line bg-paper px-3 text-sm text-ink focus:border-brand-green focus:outline-none";
  const update = (patch: Partial<ListingFormPayload>) => {
    const next = { ...dataRef.current, ...patch };
    if (snapshot(next) !== snapshot(dataRef.current)) {
      setStatus("pending");
      setConflict(false);
      setSaveMessage("");
    }
    dataRef.current = next;
    setData(next);
  };
  const rural = data.rural ?? { propertyType: "farm" as const, areaHectares: null, hasWater: false, hasEnergy: false, improvements: "", distanceToCityKm: null, regionLabel: null };
  const machine = data.machine ?? { brandId: null, model: "", year: null, usageHours: null, powerHp: null, traction: "unknown" as const, condition: "used" as const };
  const reviewMissing = getListingReviewMissing(data);
  const canPublishFromReview =
    data.publicationStatus === "draft"
    && mediaReadiness === "ready"
    && reviewMissing.length === 0;
  const categoryName = categories.find((category) => category.id === data.categoryId)?.name;
  const brandName = brands.find((brand) => brand.id === machine.brandId)?.name;
  const isNewDraft = initial.title === "Rascunho sem título";
  const effectiveWhatsAppDigits = resolveEffectiveWhatsAppDigits({
    override: useCustomContact ? customDigitsDraft : null,
    companyDefault: companyWhatsAppDigits,
  });
  const effectiveWhatsAppDisplay =
    (effectiveWhatsAppDigits ? whatsapp(effectiveWhatsAppDigits) : "") ||
    companyWhatsAppDisplay ||
    "Nenhum WhatsApp disponível";
  const customContactInvalid =
    useCustomContact &&
    customDigitsDraft.length > 0 &&
    !isValidWhatsAppDigits(customDigitsDraft);
  const setInheritContact = () => {
    setUseCustomContact(false);
    update({ contactOverrideWhatsappDigits: null });
  };
  const setCustomContact = () => {
    setUseCustomContact(true);
    const nextDigits = customDigitsDraft || "";
    update({
      contactOverrideWhatsappDigits: isValidWhatsAppDigits(nextDigits) ? nextDigits : null,
    });
  };
  const onCustomDigitsChange = (raw: string) => {
    const nextDigits = digits(raw);
    setCustomDigitsDraft(nextDigits);
    setUseCustomContact(true);
    // Empty custom must restore inheritance in the payload — never persist "".
    update({
      contactOverrideWhatsappDigits: isValidWhatsAppDigits(nextDigits) ? nextDigits : null,
    });
  };
  const goToStep = async (target: number) => {
    if (target === step) return;
    if (target < 0 || target > REVIEW_STEP) return;
    if (target === 3 && !initial.id) return;
    if (await save("autosave")) setStep(target);
  };
  const finishSave = async () => {
    if (await save("save")) {
      router.push("/admin?saved=1");
    }
  };
  const publishFromReview = async () => {
    setPublishMessage("");
    if (!(await save("save"))) return;
    if (!initial.id) return;
    setPublishPending(true);
    try {
      const current = dataRef.current;
      const result = await transitionListingAction(
        initial.id,
        current.version,
        current.listingType,
        "publish",
      );
      if (!result.ok) {
        setPublishMessage(result.message);
        if (result.reason === "conflict") {
          setConflict(true);
          setStatus("conflict");
        }
        return;
      }
      const next = {
        ...dataRef.current,
        version: result.version ?? dataRef.current.version,
        publicationStatus: "published" as const,
      };
      dataRef.current = next;
      setData(next);
      router.push("/admin?published=1");
    } finally {
      setPublishPending(false);
    }
  };
  const deleteListing = async () => {
    if (!initial.id) return;
    if (
      !window.confirm(
        "Excluir este anúncio permanentemente? Esta ação não pode ser desfeita. O anúncio e as fotos serão removidos.",
      )
    ) {
      return;
    }
    setPublishPending(true);
    setPublishMessage("");
    try {
      const current = dataRef.current;
      const result = await deleteListingAction(
        initial.id,
        current.version,
        current.listingType,
      );
      if (!result.ok) {
        setPublishMessage(result.message);
        if (result.reason === "conflict") {
          setConflict(true);
          setStatus("conflict");
        }
        return;
      }
      router.push(result.href ?? "/admin");
    } finally {
      setPublishPending(false);
    }
  };
  const mediaReadOnly = false;

  return <section className="border border-line bg-paper-elevated">
    <div className="border-b border-line px-4 py-4 sm:px-6">
      <ol className="flex flex-wrap gap-x-2 gap-y-2 text-sm" aria-label="Etapas do cadastro">
        {steps.map((label, index) => {
          const current = index === step;
          const photosLocked = index === 3 && !initial.id;
          return (
            <li key={label}>
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                disabled={photosLocked || status === "saving" || publishPending}
                onClick={() => void goToStep(index)}
                className={`min-h-11 rounded-sm px-2 py-1 text-left underline-offset-2 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${
                  current
                    ? "font-semibold text-ink"
                    : "font-medium text-ink-muted hover:text-ink hover:underline"
                }`}
              >
                {index + 1}. {label}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
    <div className="p-4 sm:p-6">
      {conflict ? <div role="alert" className="mb-5 border-l-2 border-danger bg-danger-soft px-4 py-3 text-sm text-ink">
        <p className="font-semibold">{LISTING_VERSION_CONFLICT_TITLE}</p>
        <p className="mt-1">{LISTING_VERSION_CONFLICT_HINT}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-2 font-semibold text-danger underline">Recarregar versão atual</button>
      </div> : null}
      {status === "error" ? <div role="alert" className="mb-5 border-l-2 border-danger bg-danger-soft px-4 py-3 text-sm text-ink">{saveMessage || "Não foi possível salvar as alterações."}</div> : null}
      {step === 0 ? <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">Título<input value={data.title} onChange={(e) => update({ title: e.target.value })} className={baseInput} maxLength={180} /></label>
        {data.listingType === "machine" ? <label>Categoria<select value={data.categoryId ?? ""} onChange={(e) => update({ categoryId: e.target.value || null })} className={baseInput}><option value="">Selecione</option>{categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label> : null}
        <div>
          <label>
            Preço (R$)
            <CurrencyCentsInput
              disabled={data.isPriceOnRequest}
              valueCents={data.priceCents}
              onValueCentsChange={(cents) =>
                update({
                  priceCents: cents,
                  discountCents:
                    cents == null
                      ? 0
                      : Math.min(data.discountCents, Math.max(0, cents - 1)),
                })
              }
              className={`${baseInput} disabled:cursor-not-allowed disabled:bg-line/30`}
              placeholder="R$ 0,00"
            />
          </label>
          <label className="mt-3 block">
            Desconto (R$)
            <CurrencyCentsInput
              disabled={data.isPriceOnRequest || data.priceCents === null}
              valueCents={
                data.isPriceOnRequest || !data.discountCents
                  ? null
                  : data.discountCents
              }
              onValueCentsChange={(cents) =>
                update({ discountCents: cents ?? 0 })
              }
              className={`${baseInput} disabled:cursor-not-allowed disabled:bg-line/30`}
              placeholder="R$ 0,00"
            />
          </label>
          {!data.isPriceOnRequest &&
          data.priceCents != null &&
          data.discountCents > 0 &&
          data.discountCents < data.priceCents ? (
            <p className="mt-2 text-sm text-ink-muted">
              No catálogo:{" "}
              <span className="font-semibold text-brand-orange">
                {price(data.priceCents - data.discountCents, false)}
              </span>
              {" · "}
              <span className="line-through">{price(data.priceCents, false)}</span>
              {" · "}
              <span className="font-semibold">
                −{Math.round((data.discountCents / data.priceCents) * 100)}%
              </span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-ink-muted">
              Opcional. Ex.: preço R$ 100 e desconto R$ 10 → mostra R$ 90 e −10%.
            </p>
          )}
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={data.isPriceOnRequest}
              onChange={(e) => {
                if (e.target.checked) {
                  previousPrice.current = data.priceCents;
                  previousDiscount.current = data.discountCents ?? 0;
                  update({
                    isPriceOnRequest: true,
                    priceCents: null,
                    discountCents: 0,
                  });
                } else {
                  update({
                    isPriceOnRequest: false,
                    priceCents: previousPrice.current,
                    discountCents: previousDiscount.current,
                  });
                }
              }}
            />{" "}
            Consulte o valor
          </label>
        </div>
        <label>Cidade<input value={data.city} onChange={(e) => update({ city: e.target.value })} className={baseInput} maxLength={120} /></label>
        <label>UF<input value={data.state} onChange={(e) => update({ state: e.target.value.toUpperCase().slice(0, 2) })} className={baseInput} maxLength={2} /></label>
        <label className="sm:col-span-2">Descrição<textarea value={data.description} onChange={(e) => update({ description: e.target.value })} className={`${baseInput} min-h-32 py-2`} maxLength={12000} /></label>
      </div> : null}
      {step === 1 && data.listingType === "rural_property" ? <div className="grid gap-4 sm:grid-cols-2">
        <label>Tipo de imóvel<select value={rural.propertyType} onChange={(e) => update({ rural: { ...rural, propertyType: e.target.value as typeof rural.propertyType } })} className={baseInput}><option value="farm">Fazenda</option><option value="homestead">Sítio</option><option value="smallholding">Chácara</option><option value="other">Outro</option></select></label>
        <label>Área (hectares)<input type="number" min="0.01" step="0.01" value={rural.areaHectares ?? ""} onChange={(e) => update({ rural: { ...rural, areaHectares: e.target.value ? Number(e.target.value) : null } })} className={baseInput} /></label>
        <label>Região<input value={rural.regionLabel ?? ""} onChange={(e) => update({ rural: { ...rural, regionLabel: e.target.value || null } })} className={baseInput} /></label>
        <label>Distância até a cidade (km)<input type="number" min="0" value={rural.distanceToCityKm ?? ""} onChange={(e) => update({ rural: { ...rural, distanceToCityKm: e.target.value ? Number(e.target.value) : null } })} className={baseInput} /></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={rural.hasWater} onChange={(e) => update({ rural: { ...rural, hasWater: e.target.checked } })} /> Possui água</label><label className="flex items-center gap-2"><input type="checkbox" checked={rural.hasEnergy} onChange={(e) => update({ rural: { ...rural, hasEnergy: e.target.checked } })} /> Possui energia</label>
        <label className="sm:col-span-2">Benfeitorias<textarea value={rural.improvements} onChange={(e) => update({ rural: { ...rural, improvements: e.target.value } })} className={`${baseInput} min-h-24 py-2`} /></label>
      </div> : null}
      {step === 1 && data.listingType === "machine" ? <div className="grid gap-4 sm:grid-cols-2">
        <label>Marca<select value={machine.brandId ?? ""} onChange={(e) => update({ machine: { ...machine, brandId: e.target.value || null } })} className={baseInput}><option value="">Selecione</option>{brands.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label>Modelo<input value={machine.model} onChange={(e) => update({ machine: { ...machine, model: e.target.value } })} className={baseInput} /></label>
        <label>Ano<input type="number" min="1950" max="2100" value={machine.year ?? ""} onChange={(e) => update({ machine: { ...machine, year: e.target.value ? Number(e.target.value) : null } })} className={baseInput} /></label>
        <label>Horas de uso<input type="number" min="0" value={machine.usageHours ?? ""} onChange={(e) => update({ machine: { ...machine, usageHours: e.target.value ? Number(e.target.value) : null } })} className={baseInput} /></label>
        <label>Potência (cv)<input type="number" min="1" value={machine.powerHp ?? ""} onChange={(e) => update({ machine: { ...machine, powerHp: e.target.value ? Number(e.target.value) : null } })} className={baseInput} /></label>
        <label>Tração<select value={machine.traction} onChange={(e) => update({ machine: { ...machine, traction: e.target.value as typeof machine.traction } })} className={baseInput}><option value="unknown">Não informado</option><option value="4x2">4x2</option><option value="4x4">4x4</option></select></label>
        <label>Condição<select value={machine.condition} onChange={(e) => update({ machine: { ...machine, condition: e.target.value as typeof machine.condition } })} className={baseInput}><option value="used">Usado</option><option value="refurbished">Seminovo</option><option value="like_new">Novo</option></select></label>
      </div> : null}
      {step === 2 ? (
        <fieldset className="max-w-xl space-y-4">
          <legend className="text-base font-semibold text-ink">WhatsApp deste anúncio</legend>
          <p className="text-sm text-ink-muted">
            Escolha se este anúncio usa o WhatsApp da empresa ou um número só para ele.
          </p>

          <div className="space-y-3" role="radiogroup" aria-label="Origem do WhatsApp">
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-line bg-paper-elevated px-4 py-3">
              <input
                type="radio"
                name="contact-mode"
                className="mt-1 size-4 accent-brand-green"
                checked={!useCustomContact}
                onChange={setInheritContact}
              />
              <span>
                <span className="block text-sm font-semibold text-ink">Usar WhatsApp da empresa</span>
                <span className="mt-1 block text-sm text-ink-muted">
                  {companyWhatsAppDisplay
                    ? `Número atual da empresa: ${companyWhatsAppDisplay}`
                    : "O número padrão da empresa será usado no site."}
                </span>
              </span>
            </label>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm border border-line bg-paper-elevated px-4 py-3">
              <input
                type="radio"
                name="contact-mode"
                className="mt-1 size-4 accent-brand-green"
                checked={useCustomContact}
                onChange={setCustomContact}
              />
              <span className="block text-sm font-semibold text-ink">Usar WhatsApp específico deste anúncio</span>
            </label>
          </div>

          {useCustomContact ? (
            <div>
              <label className="block max-w-md text-sm font-semibold text-ink">
                WhatsApp deste anúncio
                <input
                  value={customDigitsDraft}
                  inputMode="numeric"
                  autoComplete="tel"
                  onChange={(e) => onCustomDigitsChange(e.target.value)}
                  className={baseInput}
                  placeholder="Ex.: 5500000000000"
                  aria-invalid={customContactInvalid}
                  aria-describedby="contact-override-help"
                />
              </label>
              <p id="contact-override-help" className="mt-2 text-sm text-ink-muted">
                Informe 10 a 15 dígitos. Se deixar em branco, o anúncio volta a usar o WhatsApp da empresa.
                Isso não altera o contato padrão.
              </p>
              {customContactInvalid ? (
                <p role="alert" className="mt-2 text-sm text-danger">
                  Número incompleto. Continue digitando ou escolha o WhatsApp da empresa.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-sm border border-line bg-paper px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Número que aparece no site
            </p>
            <p className="mt-1 text-base font-medium text-ink">{effectiveWhatsAppDisplay}</p>
          </div>
        </fieldset>
      ) : null}
      {step === 3 && initial.id ? (
        <ListingMediaManager
          listingId={initial.id}
          expectedVersion={data.version}
          initialPhotos={currentPhotos}
          maxCount={photoMaxCount}
          readOnly={mediaReadOnly}
          publicationStatus={data.publicationStatus}
          listingTitle={data.title}
          onPhotosChange={(photos) => {
            setCurrentPhotos(photos);
            setPublishMessage("");
          }}
          onListingVersionChange={(version) => {
            const next = { ...dataRef.current, version };
            dataRef.current = next;
            setData(next);
          }}
          onVersionConflict={() => {
            setConflict(true);
            setStatus("conflict");
          }}
        />
      ) : null}
      {step === REVIEW_STEP ? <div className="space-y-6">
        <div>
          <h2 className="font-semibold">{isNewDraft ? "Revise o anúncio" : "Revise as alterações"}</h2>
          <p className="mt-1 text-sm text-ink-muted">{isNewDraft ? "Confira os dados antes de concluir o rascunho." : "Confira os dados antes de salvar."}</p>
        </div>
        <section aria-labelledby="review-main">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 id="review-main" className="font-semibold">Informações principais</h3><button type="button" onClick={() => void goToStep(0)} className="text-sm font-semibold text-brand-green underline">Editar informações principais</button></div>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <ReviewPair label="Título" value={optional(data.title.trim())} fullWidth />
            <ReviewPair label={data.listingType === "machine" ? "Categoria" : "Tipo de imóvel"} value={data.listingType === "machine" ? optional(categoryName) : ruralTypes[rural.propertyType]} />
            <ReviewPair label="Preço" value={price(data.priceCents, data.isPriceOnRequest)} />
            <ReviewPair
              label="Desconto"
              value={discountReview(
                data.priceCents,
                data.discountCents ?? 0,
                data.isPriceOnRequest,
              )}
            />
            <ReviewPair label="Localização" value={[data.city, data.state].filter(Boolean).join(" / ") || "Não informado"} />
            <ReviewPair label="Descrição" value={optional(data.description.trim())} fullWidth />
          </dl>
        </section>
        <section aria-labelledby="review-features">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 id="review-features" className="font-semibold">Características</h3><button type="button" onClick={() => void goToStep(1)} className="text-sm font-semibold text-brand-green underline">Editar características</button></div>
          {data.listingType === "rural_property" ? <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <ReviewPair label="Área" value={rural.areaHectares === null ? "Não informado" : `${rural.areaHectares} hectares`} />
            <ReviewPair label="Região" value={optional(rural.regionLabel)} />
            <ReviewPair label="Distância até a cidade" value={rural.distanceToCityKm === null ? "Não informado" : `${rural.distanceToCityKm} km`} />
            <ReviewPair label="Possui água" value={rural.hasWater ? "Sim" : "Não"} />
            <ReviewPair label="Possui energia" value={rural.hasEnergy ? "Sim" : "Não"} />
            <ReviewPair label="Benfeitorias" value={optional(rural.improvements.trim())} fullWidth />
          </dl> : <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <ReviewPair label="Marca" value={optional(brandName)} />
            <ReviewPair label="Modelo" value={optional(machine.model.trim())} />
            <ReviewPair label="Ano" value={optional(machine.year)} />
            <ReviewPair label="Horas de uso" value={machine.usageHours === null ? "Não informado" : `${machine.usageHours} horas`} />
            <ReviewPair label="Potência" value={machine.powerHp === null ? "Não informado" : `${machine.powerHp} cv`} />
            <ReviewPair label="Tração" value={machine.traction === "unknown" ? "Não informado" : machine.traction} />
            <ReviewPair label="Condição" value={machineConditions[machine.condition]} />
          </dl>}
        </section>
        <section aria-labelledby="review-contact">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 id="review-contact" className="font-semibold">Contato</h3><button type="button" onClick={() => void goToStep(2)} className="text-sm font-semibold text-brand-green underline">Editar contato</button></div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <ReviewPair
              label="Origem"
              value={data.contactOverrideWhatsappDigits ? "WhatsApp específico deste anúncio" : "WhatsApp da empresa"}
            />
            <ReviewPair
              label="Número no site"
              value={
                data.contactOverrideWhatsappDigits
                  ? whatsapp(data.contactOverrideWhatsappDigits)
                  : companyWhatsAppDisplay || "Contato padrão da empresa"
              }
            />
          </dl>
        </section>
        <section aria-labelledby="review-photos">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 id="review-photos" className="font-semibold">Fotos</h3><button type="button" onClick={() => void goToStep(3)} className="min-h-11 text-sm font-semibold text-brand-green underline">Editar fotos</button></div>
          <p className="text-sm text-ink-muted">{photosReviewText}</p>
          <p
            role="status"
            aria-live="polite"
            className={`mt-2 text-sm ${mediaReadiness === "ready" ? "text-brand-green" : "text-danger"}`}
          >
            {mediaStatusLabel}
          </p>
          {mediaReadiness !== "ready" ? (
            <button
              type="button"
              onClick={() => void goToStep(3)}
              className="mt-3 inline-flex min-h-11 items-center rounded-sm border border-line px-4 text-sm font-semibold"
            >
              Voltar para Fotos
            </button>
          ) : null}
        </section>
        <section aria-labelledby="review-status">
          <h3 id="review-status" className="mb-3 font-semibold">Situação</h3>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2"><ReviewPair label="Publicação" value={publicationStatuses[data.publicationStatus]} /><ReviewPair label="Situação comercial" value={commercialStatuses[data.commercialStatus]} /></dl>
        </section>
        {reviewMissing.length ? <p className="text-sm text-danger">Falta preencher: {reviewMissing.join(", ")}.</p> : <p className="text-sm text-brand-green">Todos os campos obrigatórios estão preenchidos.</p>}
        {publishMessage ? (
          <p
            role="alert"
            className={`text-sm ${publishMessage.includes("sucesso") ? "text-brand-green" : "text-danger"}`}
          >
            {publishMessage}
          </p>
        ) : null}
        {data.publicationStatus === "draft" ? (
          <p className="text-sm text-ink-muted">
            Você pode salvar o rascunho sem fotos. A publicação só é permitida com pelo menos uma foto válida.
          </p>
        ) : null}
      </div> : null}
    </div>
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <span role="status" className="text-sm text-ink-muted">{status === "pending" ? "Alterações pendentes" : status === "saving" ? "Salvando…" : status === "conflict" ? "Conflito de edição" : status === "error" ? "Erro ao salvar" : publishPending ? "Aguarde…" : "Salvo"}</span>
        {initial.id ? (
          <button
            type="button"
            disabled={status === "saving" || publishPending}
            onClick={() => void deleteListing()}
            className="min-h-11 rounded-sm border border-danger/40 px-4 text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-50"
          >
            Excluir anúncio
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={step === 0 || status === "saving" || publishPending} onClick={() => void goToStep(step - 1)} className="min-h-11 rounded-sm border border-line px-4 text-sm font-semibold disabled:opacity-40">Voltar</button>
        {step < REVIEW_STEP ? (
          <button type="button" disabled={status === "saving" || publishPending} onClick={() => void goToStep(step + 1)} className="min-h-11 rounded-sm bg-brand-green px-4 text-sm font-semibold text-white active:scale-[0.97] disabled:opacity-50">Continuar</button>
        ) : (
          <>
            <button type="button" disabled={status === "saving" || publishPending} onClick={() => void finishSave()} className="min-h-11 rounded-sm border border-line px-4 text-sm font-semibold disabled:opacity-50">Salvar alterações</button>
            {data.publicationStatus === "draft" ? (
              <button
                type="button"
                disabled={!canPublishFromReview || status === "saving" || publishPending}
                aria-disabled={!canPublishFromReview || status === "saving" || publishPending}
                aria-busy={publishPending}
                onClick={() => void publishFromReview()}
                className="min-h-11 rounded-sm bg-brand-green px-4 text-sm font-semibold text-white active:scale-[0.97] disabled:opacity-50"
              >
                {publishPending ? "Publicando…" : "Publicar"}
              </button>
            ) : null}
          </>
        )}
      </div>
    </footer>
  </section>;
}
