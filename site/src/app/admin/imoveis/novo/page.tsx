import { NewListingDraft } from "@/components/admin/new-listing-draft";

export const metadata = { title: "Novo imóvel rural — Admin" };

export default function NewRuralListingPage() {
  return <NewListingDraft listingType="rural_property" />;
}
