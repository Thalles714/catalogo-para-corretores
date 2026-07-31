import { NewListingDraft } from "@/components/admin/new-listing-draft";

export const metadata = { title: "Nova máquina — Admin" };

export default function NewMachineListingPage() {
  return <NewListingDraft listingType="machine" />;
}
