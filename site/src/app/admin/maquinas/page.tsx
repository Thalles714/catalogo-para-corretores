import type { Metadata } from "next";
import { AdminMachineFiltersForm } from "@/components/admin/admin-filters";
import { AdminPagination } from "@/components/admin/admin-empty-state";
import { AdminListingTable } from "@/components/admin/admin-listing-table";
import { AdminSaveFeedback } from "@/components/admin/admin-save-feedback";
import { fetchAdminMachineList } from "@/lib/admin/queries";
import type {
  AdminCommercialStatus,
  AdminMachineFilters,
  AdminPhotoFilter,
  AdminPublicationStatus,
} from "@/lib/admin/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = {
  title: "Admin — Máquinas",
};

function one(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function commercial(value: string | undefined): AdminCommercialStatus | "all" | undefined {
  return value === "available" || value === "reserved" || value === "sold" || value === "all"
    ? value
    : undefined;
}

function publication(value: string | undefined): AdminPublicationStatus | "all" | undefined {
  return value === "draft" || value === "published" || value === "archived" || value === "all"
    ? value
    : undefined;
}

function photo(value: string | undefined): AdminPhotoFilter | undefined {
  return value === "any" || value === "with" || value === "without" ? value : undefined;
}

export default async function AdminMachinePage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const values: AdminMachineFilters = {
    q: one(raw.q),
    publication: publication(one(raw.publication)),
    status: commercial(one(raw.status)),
    category: one(raw.category),
    brand: one(raw.brand),
    city: one(raw.city),
    photo: photo(one(raw.photo)),
    page: Math.max(1, Number(one(raw.page)) || 1),
    pageSize: [25, 50, 100].includes(Number(one(raw.pageSize))) ? Number(one(raw.pageSize)) : 25,
  };
  const result = await fetchAdminMachineList(values);
  const preserved = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, one(value)]),
  );

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-6">
        <p className="text-sm text-ink-muted">Catálogo administrativo</p>
        <p className="mt-1 text-sm text-ink-muted">{result.total} registros encontrados.</p>
      </div>
      <AdminSaveFeedback saved={one(raw.saved) === "1"} path="/admin/maquinas" />
      <AdminMachineFiltersForm values={values} />
      <div className="mt-6">
        <AdminListingTable items={result.items} segment="machine" />
        <AdminPagination page={result.page} totalPages={result.totalPages} total={result.total} basePath="/admin/maquinas" searchParams={preserved} />
      </div>
    </div>
  );
}
