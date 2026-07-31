import {
  fetchRecentHeroSlotActivity,
  heroSlotActivityLabel,
} from "@/lib/admin/hero-activity";
import { createClient } from "@/lib/supabase/server";

function formatActivityWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/** Compact recent history for Destaques mutations (admin-only via RLS). */
export async function HeroActivityRecent() {
  const supabase = await createClient();
  const rows = await fetchRecentHeroSlotActivity(supabase, 8);

  if (rows.length === 0) {
    return (
      <section className="rounded-sm border border-line bg-paper px-4 py-3 sm:px-5">
        <p className="text-sm font-medium text-ink">Histórico recente</p>
        <p className="mt-1 text-sm text-ink-muted">
          Ainda não há alterações registradas destes destaques nesta base.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-sm border border-line bg-paper px-4 py-3 sm:px-5">
      <p className="text-sm font-medium text-ink">Histórico recente</p>
      <p className="mt-0.5 text-xs text-ink-muted">
        Quem alterou o quê nos banners (somente leitura).
      </p>
      <ul className="mt-3 divide-y divide-line">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm"
          >
            <span className="text-ink">
              {heroSlotActivityLabel(row.op, row.slot)}
            </span>
            <time
              className="shrink-0 text-xs text-ink-muted"
              dateTime={row.createdAt}
            >
              {formatActivityWhen(row.createdAt)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
