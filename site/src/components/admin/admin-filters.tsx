"use client";

import { useState } from "react";
import type { AdminMachineFilters, AdminPhotoFilter, AdminPublicationStatus, AdminRuralFilters } from "@/lib/admin/types";

const input = "min-h-11 w-full rounded-sm border border-line bg-paper-elevated px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-brand-green focus:ring-2 focus:ring-brand-green/20 motion-reduce:transition-none";
type Values = AdminRuralFilters | AdminMachineFilters;

function Select({ name, value, label, children }: { name: string; value?: string; label: string; children: React.ReactNode }) {
  return <label className="grid gap-1 text-xs font-medium text-ink-muted">{label}<select name={name} defaultValue={value ?? "all"} className={input}>{children}</select></label>;
}

function Common({ values }: { values: Values }) {
  return <>
    <label className="grid gap-1 text-xs font-medium text-ink-muted sm:col-span-2 lg:col-span-1">Buscar<input name="q" type="search" defaultValue={values.q} className={input} placeholder="Título do anúncio" /></label>
    <Select name="publication" value={values.publication} label="Publicação"><option value="all">Todas</option><option value="published">Publicados</option><option value="draft">Rascunhos</option><option value="archived">Arquivados</option></Select>
    <Select name="status" value={values.status} label="Status"><option value="all">Todos</option><option value="available">Disponíveis</option><option value="reserved">Reservados</option><option value="sold">Vendidos</option></Select>
    <Select name="sort" value="updated" label="Ordenar"><option value="updated">Última atualização</option></Select>
  </>;
}

function FilterBar({ action, values, kind }: { action: string; values: Values; kind: "rural" | "machine" }) {
  const [more, setMore] = useState(false);
  const machine = kind === "machine" ? values as AdminMachineFilters : undefined;
  const rural = kind === "rural" ? values as AdminRuralFilters : undefined;
  const active = [values.city, values.photo && values.photo !== "any", rural?.propertyType && rural.propertyType !== "all", machine?.category, machine?.brand].filter(Boolean).length;
  return <form action={action} className="rounded-sm border border-line bg-paper-elevated p-3 sm:p-4">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1.7fr)_10rem_10rem_10rem_auto]"><Common values={values} /><button type="button" onClick={() => setMore(v => !v)} aria-expanded={more} className="mt-auto inline-flex min-h-11 items-center justify-center rounded-sm border border-line px-3 text-sm font-medium text-ink transition-[background-color,border-color,transform] duration-150 hover:border-brand-green hover:bg-brand-green-soft active:scale-[0.97] motion-reduce:transition-none">Mais filtros{active ? ` (${active})` : ""}</button></div>
    {more ? <div className="mt-3 grid gap-3 border-t border-line pt-3 opacity-100 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-4 motion-reduce:transition-none">
      {rural ? <Select name="propertyType" value={rural.propertyType} label="Tipo"><option value="all">Todos</option><option value="farm">Fazenda</option><option value="homestead">Sítio</option><option value="smallholding">Chácara</option><option value="other">Outro</option></Select> : null}
      {machine ? <><label className="grid gap-1 text-xs font-medium text-ink-muted">Categoria<input name="category" defaultValue={machine.category} className={input} placeholder="Ex.: Tratores" /></label><label className="grid gap-1 text-xs font-medium text-ink-muted">Marca<input name="brand" defaultValue={machine.brand} className={input} placeholder="Ex.: John Deere" /></label></> : null}
      <label className="grid gap-1 text-xs font-medium text-ink-muted">Município<input name="city" defaultValue={values.city} className={input} placeholder="Ex.: Oeiras" /></label>
      <Select name="photo" value={values.photo} label="Foto"><option value="any">Com ou sem foto</option><option value="with">Com foto</option><option value="without">Sem foto</option></Select>
      <Select name="pageSize" value={String(values.pageSize ?? 25)} label="Por página"><option value="25">25</option><option value="50">50</option><option value="100">100</option></Select>
    </div> : null}
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3"><button className="inline-flex min-h-11 items-center rounded-sm bg-brand-green px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-green-hover active:scale-[0.97] motion-reduce:transition-none">Aplicar filtros</button><a href={action} className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand-green no-underline hover:underline">Limpar filtros</a>{active ? <span className="text-xs text-ink-muted">{active} filtro{active === 1 ? "" : "s"} adicional{active === 1 ? "" : "is"} aplicado{active === 1 ? "" : "s"}</span> : null}</div>
  </form>;
}

export function AdminRuralFiltersForm({ values }: { values: AdminRuralFilters }) { return <FilterBar action="/admin/imoveis" values={values} kind="rural" />; }
export function AdminMachineFiltersForm({ values }: { values: AdminMachineFilters }) { return <FilterBar action="/admin/maquinas" values={values} kind="machine" />; }
export function parsePublication(value: string | undefined): AdminPublicationStatus | "all" | undefined { return value === "draft" || value === "published" || value === "archived" || value === "all" ? value : undefined; }
export function parsePhoto(value: string | undefined): AdminPhotoFilter | undefined { return value === "any" || value === "with" || value === "without" ? value : undefined; }
export const AdminFilters = AdminRuralFiltersForm;
