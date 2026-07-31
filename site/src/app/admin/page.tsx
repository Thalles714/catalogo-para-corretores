import Link from "next/link";
import type { Metadata } from "next";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminListingTable } from "@/components/admin/admin-listing-table";
import { AdminSaveFeedback } from "@/components/admin/admin-save-feedback";
import { AdminStat } from "@/components/admin/admin-stat";
import { fetchAdminDashboardStats, fetchAdminRecentListings } from "@/lib/admin/queries";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Admin — Visão geral" };

function one(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const published = one(raw.published) === "1";
  const saved = one(raw.saved) === "1";
  const [stats, recent] = await Promise.all([fetchAdminDashboardStats(), fetchAdminRecentListings()]);
  const total = stats.ruralTotal + stats.machineTotal;
  // Pendências de produto = catálogo apenas (foto + rascunho). Destaques ficam no bloco abaixo.
  const pending = stats.withoutPhoto + stats.drafts;
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <AdminSaveFeedback
        saved={saved || published}
        path="/admin"
        message={
          published
            ? "Anúncio publicado com sucesso."
            : "Alterações salvas com sucesso."
        }
      />
      <section>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <AdminStat label="Total de anúncios" value={total} />
          <AdminStat label="Publicados" value={stats.published} tone="ok" />
          <AdminStat label="Rascunhos" value={stats.drafts} />
          <AdminStat label="Pendências" value={pending} tone={pending ? "warn" : "ok"} />
        </div>
      </section>
      <section>
        <div className="admin-glass-card overflow-hidden">
          <div className="border-b border-line/70 px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold">Pendências para revisar</h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Itens que precisam de atenção antes da publicação.
            </p>
          </div>
          <div className="divide-y divide-line/60">
            <Link
              href="/admin/imoveis?photo=without"
              className="flex items-center justify-between gap-4 px-5 py-4 no-underline transition-colors duration-150 hover:bg-white/40 motion-reduce:transition-none sm:px-6"
            >
              <span>
                <span className="block text-sm font-medium text-ink">Anúncios sem foto</span>
                <span className="text-xs text-ink-muted">Inclua uma imagem antes de publicar.</span>
              </span>
              <strong className="tabular-nums text-warning">{stats.withoutPhoto}</strong>
            </Link>
            <Link
              href="/admin/imoveis?publication=draft"
              className="flex items-center justify-between gap-4 px-5 py-4 no-underline transition-colors duration-150 hover:bg-white/40 motion-reduce:transition-none sm:px-6"
            >
              <span>
                <span className="block text-sm font-medium text-ink">Rascunhos</span>
                <span className="text-xs text-ink-muted">Revise os dados e a publicação.</span>
              </span>
              <strong className="tabular-nums text-warning">{stats.drafts}</strong>
            </Link>
            <Link
              href="/admin/destaques"
              className="flex items-center justify-between gap-4 px-5 py-4 no-underline transition-colors duration-150 hover:bg-white/40 motion-reduce:transition-none sm:px-6"
            >
              <span>
                <span className="block text-sm font-medium text-ink">Destaques da Home</span>
                <span className="text-xs text-ink-muted">
                  {stats.heroUsingPlaceholders
                    ? "Uma imagem temporária está em uso."
                    : "Prévia disponível para revisão."}
                </span>
              </span>
              <span className="text-sm font-medium text-brand-green">Revisar</span>
            </Link>
          </div>
        </div>
      </section>
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Atualizados recentemente</h2>
            <p className="text-sm text-ink-muted">Últimas alterações no catálogo.</p>
          </div>
          <Link href="/admin/imoveis" className="text-sm font-medium no-underline hover:underline">
            Ver todos
          </Link>
        </div>
        {recent.length ? (
          <AdminListingTable items={recent} segment="rural" />
        ) : (
          <AdminEmptyState
            title="Nenhum anúncio cadastrado"
            description="As atualizações aparecerão aqui quando houver anúncios."
          />
        )}
      </section>
    </div>
  );
}
