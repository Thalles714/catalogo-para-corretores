import { notFound } from "next/navigation";
import { ListingForm } from "@/components/admin/listing-form";
import { AdminPageInfo } from "@/components/admin/admin-shell";
import { getCompanyContact } from "@/lib/contact/company-contact";
import { loadAdminListingGallery } from "@/lib/media/listing-photo-gallery";
import { LISTING_PHOTO_MAX_COUNT } from "@/lib/media/listing-photo-contract";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Editar imóvel rural — Admin" };

export default async function EditRuralListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: listing }, { data: categories }, galleryResult, company] = await Promise.all([
    supabase.from("listings").select("*, rural_property_details(*)").eq("id", id).eq("listing_type", "rural_property").single(),
    supabase.from("categories").select("id, name").eq("listing_type", "rural_property").eq("is_active", true).order("name"),
    loadAdminListingGallery(id, supabase),
    getCompanyContact(),
  ]);
  if (!listing) notFound();
  const rural = listing.rural_property_details as {
    property_type: "farm" | "homestead" | "smallholding" | "other"; area_hectares: number; has_water: boolean; has_energy: boolean;
    improvements: string; distance_to_city_km: number | null; region_label: string | null;
  } | null;
  const initialPhotos = galleryResult.ok ? galleryResult.gallery.photos : [];
  return <div className="mx-auto max-w-4xl"><AdminPageInfo title="Editar imóvel rural" description={listing.title} /><p className="mb-4 text-sm text-ink-muted">Imóvel rural · rascunhos são salvos automaticamente.</p><ListingForm
    key={`${listing.id}-v${listing.version}`}
    categories={categories ?? []} brands={[]}
    initialPhotos={initialPhotos}
    photoMaxCount={LISTING_PHOTO_MAX_COUNT}
    companyWhatsAppDigits={company.whatsappDigits}
    companyWhatsAppDisplay={company.whatsappDisplay}
    initial={{ id: listing.id, listingType: "rural_property", expectedVersion: listing.version, version: listing.version, publicationStatus: listing.publication_status, commercialStatus: listing.commercial_status, title: listing.title, description: listing.description, city: listing.city, state: listing.state, priceCents: listing.price_cents, discountCents: listing.discount_cents ?? 0, isPriceOnRequest: listing.is_price_on_request, categoryId: listing.category_id, contactOverrideWhatsappDigits: listing.contact_override_whatsapp_digits, rural: rural ? { propertyType: rural.property_type, areaHectares: rural.area_hectares, hasWater: rural.has_water, hasEnergy: rural.has_energy, improvements: rural.improvements, distanceToCityKm: rural.distance_to_city_km, regionLabel: rural.region_label } : undefined }}
  /></div>;
}
