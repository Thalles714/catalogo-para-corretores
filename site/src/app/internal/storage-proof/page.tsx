import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured, requireAdmin } from "@/lib/auth";
import { createListingImageSignedUrl } from "@/lib/storage/signed-url";

export const metadata: Metadata = {
  title: "Storage proof (internal)",
  robots: { index: false, follow: false },
};

const DEMO_PUBLISHED_PATH =
  "33333333-3333-3333-3333-333333333301/00000000-0000-4000-8000-000000000001.webp";
const DEMO_DRAFT_LISTING_HINT = "44444444-4444-4444-4444-444444444402";

/**
 * Temporary internal proof page for signed URLs (Part 0B.3).
 * Requires configured Supabase + admin session to exercise storage.
 * Without Docker/local stack this page documents the pending state.
 */
export default async function StorageProofPage() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 text-sm">
        <h1 className="text-xl font-semibold">Storage proof</h1>
        <p className="mt-4 text-stone-600">
          Supabase não configurado. Com Docker + <code>supabase start</code>,
          defina <code>.env.local</code>, faça login como admin e recarregue
          esta página para gerar URL assinada de teste.
        </p>
        <p className="mt-4">
          <Link href="/" className="text-green-800 underline">
            Início
          </Link>
        </p>
      </main>
    );
  }

  const gate = await requireAdmin();
  if (!gate.ok) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 text-sm">
        <h1 className="text-xl font-semibold">Storage proof</h1>
        <p className="mt-4">Acesso restrito a administrador ({gate.reason}).</p>
        <Link href="/login?next=/internal/storage-proof" className="text-green-800 underline">
          Login
        </Link>
      </main>
    );
  }

  const published = await createListingImageSignedUrl(DEMO_PUBLISHED_PATH, {
    expiresIn: 60,
    asAdmin: true,
  });

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10 text-sm">
      <h1 className="text-xl font-semibold">Storage proof (assinada)</h1>
      <p className="text-stone-600">
        Bucket privado <code>listing-images</code>. Não usa{" "}
        <code>getPublicUrl()</code>. TTL padrão desta prova: 60s. Cache: URLs
        assinadas não devem ser cacheadas por CDN compartilhado; preferir
        revalidação curta ou fetch sob demanda no servidor.
      </p>
      <div className="rounded border border-stone-200 bg-white p-4">
        <p className="font-medium">Path demo publicado (seed)</p>
        <code className="break-all text-xs">{DEMO_PUBLISHED_PATH}</code>
        {published.ok ? (
          <div className="mt-3 space-y-2">
            <p>
              URL gerada (expira em {published.expiresIn}s). Objeto binário só
              existirá após upload real no Storage — se a imagem falhar ao
              carregar, a assinatura ainda prova a API.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={published.signedUrl}
              alt="Prova de URL assinada"
              className="max-h-48 border border-stone-200 bg-stone-100"
            />
            <p className="break-all text-xs text-stone-500">{published.signedUrl}</p>
          </div>
        ) : (
          <p className="mt-3 text-amber-800">
            Não foi possível assinar: {published.reason}
            {published.message ? ` — ${published.message}` : ""}. Esperado se o
            objeto ainda não foi enviado ao bucket (seed só grava metadata).
          </p>
        )}
      </div>
      <p className="text-stone-600">
        Listing draft seed id <code>{DEMO_DRAFT_LISTING_HINT}</code> não deve
        receber URL utilizável para anônimos (RLS). Admin pode assinar apenas se
        o objeto existir e a policy permitir.
      </p>
      <Link href="/admin" className="text-green-800 underline">
        Voltar ao admin
      </Link>
    </main>
  );
}
