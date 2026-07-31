import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { isSupabaseConfigured } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Login — Admin",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ next?: string }>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/admin";

  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-8 bg-paper px-4 py-14 text-ink sm:px-6">
      <p className="text-sm">
        <Link
          href="/"
          className="font-medium text-brand-green underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
        >
          ← Início
        </Link>
      </p>

      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
          Entrar
        </h1>
        <p className="mt-3 text-base text-ink-muted">
          Acesso restrito à equipe. Não há cadastro público neste site.
        </p>
      </div>

      {!isSupabaseConfigured() ? (
        <div
          role="status"
          className="rounded-md border border-warning bg-warning-soft px-4 py-3 text-sm text-warning"
        >
          Supabase ainda não configurado. Copie <code>.env.example</code> para{" "}
          <code>.env.local</code> e preencha URL + anon key. Veja{" "}
          <code>docs/SUPABASE-SETUP.md</code>.
        </div>
      ) : null}

      <LoginForm nextPath={nextPath} />
    </main>
  );
}
