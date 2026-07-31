"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { logoutAction } from "@/app/login/actions";
import { ADMIN_NAV } from "@/lib/admin/types";
import { cn } from "@/lib/cn";

const pageInfo: Record<string, { title: string; description: string }> = {
  "/admin": { title: "Visão geral", description: "Acompanhe o catálogo e resolva pendências." },
  "/admin/imoveis": { title: "Imóveis rurais", description: "Localize e revise os anúncios do catálogo." },
  "/admin/maquinas": { title: "Máquinas", description: "Localize e revise os anúncios do catálogo." },
  "/admin/destaques": { title: "Destaques da Home", description: "Dois banners da Home. Destaque 1 abre primeiro." },
  "/admin/contato": { title: "Contato padrão", description: "Defina o WhatsApp da empresa para anúncios sem número próprio." },
  "/admin/usuarios": { title: "Usuários", description: "Quem pode entrar no painel e com qual papel." },
};
const pageInfoForPath = (pathname: string) => {
  if (pathname === "/admin/imoveis/novo") return { title: "Novo imóvel rural", description: "Preencha os dados para criar um rascunho." };
  if (pathname === "/admin/maquinas/novo") return { title: "Nova máquina", description: "Preencha os dados para criar um rascunho." };
  if (/^\/admin\/imoveis\/[^/]+\/editar$/.test(pathname)) return { title: "Editar imóvel rural", description: "Revise e atualize este anúncio." };
  if (/^\/admin\/maquinas\/[^/]+\/editar$/.test(pathname)) return { title: "Editar máquina", description: "Revise e atualize este anúncio." };
  return pageInfo[pathname] ?? pageInfo["/admin"];
};
const AdminPageInfoContext = createContext<(info: { title: string; description: string } | null) => void>(() => {});

export function AdminPageInfo({ title, description }: { title: string; description: string }) {
  const setInfo = useContext(AdminPageInfoContext);
  useEffect(() => {
    setInfo({ title, description });
    return () => setInfo(null);
  }, [description, setInfo, title]);
  return null;
}
function NewListing() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const initialFocus = window.setTimeout(() => {
      dialog.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
    }, 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !dialog.current) return;
      const nodes = Array.from(
        dialog.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      );
      const first = nodes[0];
      const last = nodes.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(initialFocus);
      window.removeEventListener("keydown", onKey);
    };
  }, [close, open]);

  const modal = open
    ? createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
          <button
            type="button"
            aria-label="Fechar novo anúncio"
            onClick={close}
            className="absolute inset-0 bg-ink/40"
          />
          <section
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-listing-title"
            aria-describedby="new-listing-description"
            className="relative z-10 w-full max-w-lg rounded-xl border border-line/80 bg-paper-elevated/95 shadow-md backdrop-blur-md transition-[opacity,transform] duration-[200ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="new-listing-title" className="text-lg font-semibold">Novo anúncio</h2>
                <p id="new-listing-description" className="mt-1 text-sm text-ink-muted">
                  Escolha o tipo de anúncio que deseja cadastrar.
                </p>
              </div>
              <button type="button" onClick={close} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-xl text-ink-muted transition-colors duration-150 hover:bg-brand-green-soft hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none" aria-label="Fechar">×</button>
            </div>
            <div className="grid gap-3 px-5 py-5 sm:px-6">
              {[
                ["Imóvel rural", "Fazendas, sítios e propriedades rurais", "/admin/imoveis/novo"],
                ["Máquina", "Tratores, implementos e equipamentos", "/admin/maquinas/novo"],
              ].map(([title, description, href]) => (
                <Link key={title} href={href} onClick={close} className="flex min-h-16 items-center justify-between gap-4 rounded-xl border border-line/80 bg-paper/60 px-4 text-left text-ink no-underline transition-colors duration-150 hover:border-brand-green/40 hover:bg-brand-green-soft motion-reduce:transition-none">
                  <span><span className="block text-sm font-semibold">{title}</span><span className="mt-0.5 block text-sm text-ink-muted">{description}</span></span>
                  <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-brand-green">Criar</span>
                </Link>
              ))}
            </div>
            <p className="border-t border-line px-5 py-3 text-xs text-ink-muted sm:px-6">Você poderá preencher e salvar por etapas.</p>
          </section>
        </div>,
        document.body,
      )
    : null;

  return <>{/* The dialog is portaled to body, outside page stacking contexts. */}<button ref={trigger} type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-orange px-4 text-sm font-semibold text-ink transition-[background-color,transform] duration-150 hover:bg-brand-orange-hover active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange motion-reduce:transition-none">Novo anúncio</button>{modal}</>;
}
function Navigation({
  email,
  onNavigate,
  canManageContact = false,
}: {
  email?: string;
  onNavigate?: () => void;
  canManageContact?: boolean;
}) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="flex flex-col gap-1 p-3" aria-label="Admin">
        {ADMIN_NAV.filter((item) => !("adminOnly" in item && item.adminOnly) || canManageContact).map(
          (item) => {
            const active =
              "exact" in item && item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-lg px-3 text-sm no-underline transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none",
                  active
                    ? "bg-white/12 font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]"
                    : "text-white/65 hover:bg-white/8 hover:text-white",
                )}
              >
                {item.label}
              </Link>
            );
          },
        )}
      </nav>
      <div className="mt-auto border-t border-white/10 p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-brand-orange no-underline hover:underline"
        >
          Ver site
        </Link>
        <div className="mt-3 border-t border-white/10 pt-3">
          <p className="truncate px-3 text-xs text-white/50">{email}</p>
          <p className="px-3 text-xs font-semibold text-white/85">Administrador</p>
        </div>
        <form action={logoutAction} className="mt-2">
          <button className="inline-flex min-h-11 w-full items-center rounded-lg px-3 text-sm text-white/55 transition-colors duration-150 hover:bg-danger/20 hover:text-white motion-reduce:transition-none">
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}
export function AdminShell({
  email,
  canManageContact = false,
  children,
}: {
  email?: string;
  canManageContact?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pageOverride, setPageOverride] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const info = pageOverride ?? pageInfoForPath(pathname);
  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
      if (event.key === "Tab" && drawer.current) {
        const nodes = Array.from(
          drawer.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled])"),
        );
        const first = nodes[0],
          last = nodes.at(-1);
        if (
          first &&
          last &&
          ((event.shiftKey && document.activeElement === first) ||
            (!event.shiftKey && document.activeElement === last))
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    window.setTimeout(() => drawer.current?.querySelector<HTMLElement>("button,a")?.focus(), 0);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <AdminPageInfoContext.Provider value={setPageOverride}>
      <div className="admin-shell-canvas flex min-h-full text-ink">
        <aside className="admin-sidebar-surface fixed inset-y-0 left-0 z-20 hidden w-64 border-r lg:flex lg:flex-col">
          <div className="border-b border-white/10 p-4">
            <p className="text-base font-bold tracking-tight text-white">Catálogo Rural PI</p>
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-white/45">
              Painel
            </p>
            <div className="mt-4">
              <NewListing />
            </div>
          </div>
          <Navigation email={email} canManageContact={canManageContact} />
        </aside>
        <div className="min-w-0 flex-1 lg:pl-64">
          <header className="admin-topbar-glass sticky top-0 z-30 flex min-h-15 items-center gap-3 px-4 sm:px-6">
            <button
              ref={toggle}
              type="button"
              aria-label="Abrir menu"
              aria-expanded={open}
              aria-controls={id}
              onClick={() => setOpen(true)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-paper-elevated/80 text-lg lg:hidden"
            >
              ☰
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-bold tracking-tight">{info.title}</h1>
              <p className="hidden text-xs text-ink-muted sm:block">{info.description}</p>
            </div>
            <Link
              href="/"
              className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand-green no-underline hover:bg-brand-green-soft lg:inline-flex"
            >
              Ver site
            </Link>
            <div className="lg:hidden">
              <NewListing />
            </div>
          </header>
          <main className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
        {open ? (
          <div className="fixed inset-0 z-40 lg:hidden" role="presentation">
            <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" />
            <div
              id={id}
              ref={drawer}
              role="dialog"
              aria-modal="true"
              aria-label="Menu administrativo"
              className="admin-sidebar-surface absolute inset-y-0 left-0 flex w-[86vw] max-w-[20rem] flex-col overflow-hidden border-r shadow-md"
            >
              <div className="flex items-center justify-between border-b border-white/10 p-3">
                <div>
                  <p className="text-sm font-semibold text-white">Catálogo Rural PI</p>
                  <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-white/45">
                    Painel
                  </p>
                </div>
                <button
                  className="min-h-11 min-w-11 rounded-lg text-lg text-white/70"
                  aria-label="Fechar menu"
                  onClick={() => {
                    setOpen(false);
                    toggle.current?.focus();
                  }}
                >
                  ×
                </button>
              </div>
              <div className="p-3">
                <NewListing />
              </div>
              <Navigation
                email={email}
                canManageContact={canManageContact}
                onNavigate={() => setOpen(false)}
              />
            </div>
          </div>
        ) : null}
      </div>
    </AdminPageInfoContext.Provider>
  );
}
export const AdminSidebar = AdminShell;
export const AdminHeader = AdminShell;
