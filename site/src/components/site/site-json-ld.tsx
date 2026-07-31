import { contact } from "@/data/contact";
import { getCompanyContact } from "@/lib/contact/company-contact";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Conservative RealEstateAgent JSON-LD — only verified fields.
 * No address, reviews, geo, inventory counts, or invented hours.
 * Telephone follows company contact resolution (DB → env → static).
 */
export async function SiteJsonLd() {
  const company = await getCompanyContact();
  const telephone = company.telephoneE164 ?? contact.telephoneE164;

  const data = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: contact.professionalName,
    brand: {
      "@type": "Brand",
      name: contact.brandName,
    },
    telephone,
    areaServed: {
      "@type": "AdministrativeArea",
      name: contact.areaServed,
    },
    sameAs: [contact.instagramUrl],
    identifier: {
      "@type": "PropertyValue",
      name: "CRECI",
      value: contact.creciNumber,
    },
    url: getSiteUrl(),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
