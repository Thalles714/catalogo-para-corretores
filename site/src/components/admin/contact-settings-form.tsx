"use client";

import { useId, useState, useTransition } from "react";
import { updateContactSettingsAction } from "@/app/admin/contact-actions";
import {
  formatWhatsAppDisplay,
  normalizeWhatsAppDigits,
} from "@/lib/contact/whatsapp-digits";

const baseInput =
  "mt-1.5 block w-full min-h-11 rounded-sm border border-line bg-paper px-3 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green";

/**
 * Admin form for the company WhatsApp default.
 * Editing here updates inheriting listings only — custom overrides stay untouched.
 */
export function ContactSettingsForm({
  initialDigits,
  initialDisplay,
}: {
  initialDigits: string;
  initialDisplay: string;
}) {
  const inputId = useId();
  const helpId = useId();
  const statusId = useId();
  const [digits, setDigits] = useState(initialDigits);
  const [savedDigits, setSavedDigits] = useState(initialDigits);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  const display = formatWhatsAppDisplay(digits) || initialDisplay;
  const dirty = normalizeWhatsAppDigits(digits) !== savedDigits;

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setMessage("");
    setError(false);
    startTransition(async () => {
      const result = await updateContactSettingsAction({ whatsappDigits: digits });
      if (!result.ok) {
        setError(true);
        setMessage(result.message);
        return;
      }
      setSavedDigits(result.whatsappDigits);
      setDigits(result.whatsappDigits);
      setError(false);
      setMessage("Contato padrão salvo. Anúncios sem número próprio passam a usar este WhatsApp.");
    });
  };

  return (
    <form onSubmit={onSubmit} className="max-w-xl space-y-6" noValidate>
      <div className="rounded-sm border border-line bg-paper-elevated p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold tracking-tight text-ink">
          WhatsApp da empresa
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Este número aparece nos botões do site quando o anúncio não tem um WhatsApp próprio.
          Trocar aqui não altera anúncios que já usam número específico.
        </p>

        <label htmlFor={inputId} className="mt-6 block text-sm font-semibold text-ink">
          Número do WhatsApp
        </label>
        <input
          id={inputId}
          name="whatsappDigits"
          inputMode="numeric"
          autoComplete="tel"
          value={digits}
          onChange={(event) => setDigits(normalizeWhatsAppDigits(event.target.value).slice(0, 15))}
          className={baseInput}
          aria-describedby={helpId}
          required
        />
        <p id={helpId} className="mt-2 text-sm text-ink-muted">
          Use só números, com DDI e DDD quando possível. Exemplo: 5500000000000.
        </p>

        <dl className="mt-5 grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Como aparece
            </dt>
            <dd className="mt-1 text-base font-medium text-ink">{display || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Situação
            </dt>
            <dd className="mt-1 text-base text-ink">
              {dirty ? "Alterações não salvas" : "Salvo"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={pending || !dirty}
          className="inline-flex min-h-11 items-center justify-center rounded-sm bg-brand-green px-5 text-sm font-semibold text-white transition-[background-color,opacity] duration-150 hover:bg-brand-green-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none"
        >
          {pending ? "Salvando…" : "Salvar contato padrão"}
        </button>
        {message ? (
          <p
            id={statusId}
            role="status"
            className={error ? "text-sm text-danger" : "text-sm text-ink-muted"}
          >
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
