"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createListingDraftAction } from "@/app/admin/listing-actions";
import type { ListingType } from "@/types/database";

export function NewListingDraft({ listingType }: { listingType: ListingType }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const label = listingType === "machine" ? "máquina" : "imóvel rural";
  return <section className="max-w-xl border border-line bg-paper-elevated p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Criar rascunho de {label}</h2>
    <p className="mt-2 text-sm text-ink-muted">O rascunho é salvo imediatamente e pode ser concluído em etapas.</p>
    {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
    <button type="button" disabled={pending} onClick={() => startTransition(async () => {
      const result = await createListingDraftAction(listingType);
      if (result.ok && result.href) router.replace(result.href);
      else if (!result.ok) setError(result.message);
    })} className="mt-5 min-h-11 rounded-sm bg-brand-green px-4 text-sm font-semibold text-white active:scale-[0.97] disabled:opacity-60">
      {pending ? "Criando rascunho…" : "Criar rascunho"}
    </button>
  </section>;
}
