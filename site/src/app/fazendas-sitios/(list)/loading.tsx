import { LoadingState } from "@/components/ui";
import { SiteShell } from "@/components/site/site-shell";

export default function FazendasSitiosLoading() {
  return (
    <SiteShell>
      <div className="ds-container py-8 sm:py-12">
        <LoadingState label="Carregando catálogo de imóveis…" count={6} />
      </div>
    </SiteShell>
  );
}
