import { notFound } from "next/navigation";
import { ListingForm } from "@/components/admin/listing-form";
import { AdminPageInfo } from "@/components/admin/admin-shell";
import { getCompanyContact } from "@/lib/contact/company-contact";
import { loadAdminListingGallery } from "@/lib/media/listing-photo-gallery";
import { LISTING_PHOTO_MAX_COUNT } from "@/lib/media/listing-photo-contract";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Editar máquina — Admin" };

export default async function EditMachineListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: listing }, { data: categories }, { data: brands }, galleryResult, company] = await Promise.all([
    supabase.from("listings").select("*, machine_details(*)").eq("id", id).eq("listing_type", "machine").single(),
    supabase.from("categories").select("id, name").eq("listing_type", "machine").eq("is_active", true).order("name"),
    supabase.from("brands").select("id, name").eq("is_active", true).order("name"),
    loadAdminListingGallery(id, supabase),
    getCompanyContact(),
  ]);
  if (!listing) notFound();
  const machine = listing.machine_details as {
    brand_id: string; model: string; year: number; usage_hours: number | null; power_hp: number | null;
    traction: "4x2" | "4x4" | "unknown"; condition: "used" | "refurbished" | "like_new";
  } | null;
  const initialPhotos = galleryResult.ok ? galleryResult.gallery.photos : [];
  return <div className="mx-auto max-w-4xl"><AdminPageInfo title="Editar máquina" description={listing.title} /><p className="mb-4 text-sm text-ink-muted">Máquina · rascunhos são salvos automaticamente.</p><ListingForm
    key={`${listing.id}-v${listing.version}`}
    categories={categories ?? []} brands={brands ?? []}
    initialPhotos={initialPhotos}
    photoMaxCount={LISTING_PHOTO_MAX_COUNT}
    companyWhatsAppDigits={company.whatsappDigits}
    companyWhatsAppDisplay={company.whatsappDisplay}
    initial={{ id: listing.id, listingType: "machine", expectedVersion: listing.version, version: listing.version, publicationStatus: listing.publication_status, commercialStatus: listing.commercial_status, title: listing.title, description: listing.description, city: listing.city, state: listing.state, priceCents: listing.price_cents, discountCents: listing.discount_cents ?? 0, isPriceOnRequest: listing.is_price_on_request, categoryId: listing.category_id, contactOverrideWhatsappDigits: listing.contact_override_whatsapp_digits, machine: machine ? { brandId: machine.brand_id, model: machine.model, year: machine.year, usageHours: machine.usage_hours, powerHp: machine.power_hp, traction: machine.traction, condition: machine.condition } : undefined }}
  /></div>;
}
