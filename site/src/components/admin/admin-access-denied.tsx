"use client";

import Link from "next/link";
import { useFormStatus } from "react-dom";
import { logoutAction } from "@/app/login/actions";

function LogoutButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand-green px-5 py-3 text-sm font-semibold text-white transition-[background-color,transform,opacity] duration-150 hover:bg-brand-green-hover active:scale-[0.97] disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none sm:w-auto"
    >
      {pending ? "Saindo..." : "Sair e entrar com outra conta"}
    </button>
  );
}

export function AdminAccessDenied() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center px-4 py-12 sm:px-6 sm:py-16">
      <section
        aria-labelledby="access-denied-title"
        className="border-l-4 border-brand-green pl-5 sm:pl-6"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-green">
          Piauí
        </p>
        <h1
          id="access-denied-title"
          className="mt-4 max-w-lg font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
        >
          Você não tem acesso ao painel
        </h1>
        <p className="mt-3 max-w-md text-base leading-7 text-ink-muted">
          Esta conta não possui permissão administrativa.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <form action={logoutAction}>
            <LogoutButton />
          </form>
          <Link
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-line bg-paper-elevated px-5 py-3 text-sm font-semibold text-ink no-underline transition-[background-color,transform] duration-150 hover:bg-brand-green-soft active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none sm:w-auto"
          >
            Voltar ao site
          </Link>
        </div>
      </section>
    </main>
  );
}
