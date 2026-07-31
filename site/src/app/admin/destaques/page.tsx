import type { Metadata } from "next";
import { HeroActivityRecent } from "@/components/admin/hero-activity-recent";
import { HeroSelectionPreview } from "@/components/admin/hero-selection-preview";
import { fetchAdminHeroPreview } from "@/lib/admin/queries";

export const metadata: Metadata = {
  title: "Admin — Destaques da Home",
};

export default async function AdminHighlightsPage() {
  const preview = await fetchAdminHeroPreview();

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-ink">Destaques da Home</p>
        <p className="mt-1 max-w-3xl text-sm text-ink-muted">
          Dois banners da Home. Destaque 1 abre primeiro.
        </p>
      </div>
      <HeroSelectionPreview
        slides={preview.slides}
        selectionAvailable={preview.selectionAvailable}
      />
      <HeroActivityRecent />
    </div>
  );
}
