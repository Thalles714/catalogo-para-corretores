import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { getCompanyContact } from "@/lib/contact/company-contact";
import { fetchFilterOptions } from "@/lib/listings/queries";

export async function SiteShell({ children }: { children: ReactNode }) {
  const [{ categories }, company] = await Promise.all([
    fetchFilterOptions("machine"),
    getCompanyContact(),
  ]);

  return (
    <>
      <SiteHeader
        machineCategories={categories}
        whatsappDigits={company.whatsappDigits}
      />
      <div className="flex-1">{children}</div>
      <SiteFooter
        whatsappDigits={company.whatsappDigits}
        whatsappDisplay={company.whatsappDisplay}
      />
    </>
  );
}
