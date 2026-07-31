/**
 * Admin listing DAL — server-only, anon client + RLS (is_admin).
 * Never import into Client Components with secrets.
 */

export type AdminPublicationStatus = "draft" | "published" | "archived";
export type AdminCommercialStatus = "available" | "reserved" | "sold";
export type AdminPhotoFilter = "any" | "with" | "without";

export type AdminDashboardStats = {
  ruralTotal: number;
  machineTotal: number;
  published: number;
  drafts: number;
  reserved: number;
  sold: number;
  withoutPhoto: number;
  heroActiveCount: number;
  heroUsingPlaceholders: boolean;
};

export type AdminListItem = {
  id: string;
  slug: string;
  listingType: "machine" | "rural_property";
  title: string;
  city: string | null;
  state: string | null;
  priceLabel: string;
  publicationStatus: AdminPublicationStatus;
  commercialStatus: AdminCommercialStatus;
  updatedAt: string;
  version: number;
  publishedAt: string | null;
  isFeatured: boolean;
  hasPhoto: boolean;
  coverUrl: string | null;
  coverAlt: string;
  publicHref: string;
  /** Rural property type label or machine category */
  typeLabel: string | null;
  brandModel: string | null;
  year: number | null;
};

export type AdminListResult = {
  items: AdminListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type AdminRuralFilters = {
  q?: string;
  publication?: AdminPublicationStatus | "all";
  status?: AdminCommercialStatus | "all";
  propertyType?: string | "all";
  city?: string;
  photo?: AdminPhotoFilter;
  page?: number;
  pageSize?: number;
};

export type AdminMachineFilters = {
  q?: string;
  publication?: AdminPublicationStatus | "all";
  status?: AdminCommercialStatus | "all";
  category?: string;
  brand?: string;
  city?: string;
  photo?: AdminPhotoFilter;
  page?: number;
  pageSize?: number;
};

export const ADMIN_PAGE_SIZE = 25;

export const ADMIN_NAV = [
  { href: "/admin", label: "Visão geral", exact: true },
  { href: "/admin/imoveis", label: "Imóveis rurais" },
  { href: "/admin/maquinas", label: "Máquinas" },
  { href: "/admin/destaques", label: "Destaques da Home", adminOnly: true },
  { href: "/admin/contato", label: "Contato", adminOnly: true },
  { href: "/admin/usuarios", label: "Usuários", adminOnly: true },
] as const;
