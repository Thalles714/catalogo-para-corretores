import type { Metadata } from "next";
import Link from "next/link";
import { DesignSystemDemo } from "./design-system-demo";

export const metadata: Metadata = {
  title: "Design system (interno)",
  robots: { index: false, follow: false },
  description: "Página interna de revisão de tokens e componentes — noindex.",
};

export default function DesignSystemPage() {
  return (
    <main className="ds-container max-w-5xl py-10 sm:py-14">
      <header className="mb-10 flex flex-col gap-4 border-b border-line pb-8 sm:mb-12">
        <p className="ds-label text-brand-orange">Interno · noindex</p>
        <h1 className="ds-display max-w-3xl text-ink">Design system</h1>
        <p className="max-w-2xl text-ink-muted">
          Tokens e componentes. Paleta das logos (verde{" "}
          <code className="text-ink">#005400</code> + laranja{" "}
          <code className="text-ink">#FCA830</code>). Tipografia: Inter em todo
          o site. Superfícies metálicas/glass — sem pastéis. Não é página
          pública.
        </p>
        <p className="text-sm">
          <Link
            href="/"
            className="font-medium text-brand-green underline-offset-2 hover:underline"
          >
            ← Início
          </Link>
        </p>
      </header>
      <DesignSystemDemo />
    </main>
  );
}
