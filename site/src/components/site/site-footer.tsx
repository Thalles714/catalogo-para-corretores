import Link from "next/link";
import { DemoSafeLink } from "@/components/site/demo-contact-notice";
import { contact } from "@/data/contact";
import {
  footerCatalogLinks,
  footerPageLinks,
} from "@/data/navigation";
import { siteContent } from "@/data/site-content";
import { WhatsAppButton } from "@/components/ui";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

/** Closing CTA + commercial catalog footer (ink band). */
export function SiteFooter({
  whatsappDigits = null,
}: {
  whatsappDigits?: string | null;
  /** @deprecated Kept for call-site compat; contact links are label-only. */
  whatsappDisplay?: string;
}) {
  const year = new Date().getFullYear();
  const cta = siteContent.home.finalCta;
  const footerWhatsAppHref = buildWhatsAppUrl({
    source: "footer",
    genericMessage: siteContent.whatsapp.home,
    whatsappDigits,
  });

  return (
    <footer className="mt-auto bg-ink text-white">
      <div id="contato" className="border-b border-white/10">
        <div className="ds-container grid gap-8 py-10 sm:gap-10 sm:py-14 lg:grid-cols-[minmax(0,1.5fr)_auto] lg:items-center">
          <div className="min-w-0 max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-pretty text-white sm:text-4xl">
              {cta.title}
            </h2>
            <p className="mt-3 text-base text-white/70 sm:text-lg">{cta.description}</p>
          </div>
          <WhatsAppButton
            size="lg"
            source="home-final"
            variant="orange"
            whatsappDigits={whatsappDigits}
            genericMessage={siteContent.whatsapp.contact}
            className="w-full justify-center sm:w-auto lg:justify-self-end"
          >
            {cta.button}
          </WhatsAppButton>
        </div>
      </div>

      <div className="ds-container grid gap-10 py-10 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-12 sm:py-12 lg:grid-cols-[minmax(0,1.4fr)_1fr_1fr] lg:gap-12">
        <div className="flex flex-col gap-4 sm:col-span-2 lg:col-span-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-mono-cropped.png"
            alt={siteContent.brandPublicName}
            className="h-14 w-auto max-w-[220px] shrink-0 self-start object-contain sm:h-16 sm:max-w-[240px]"
            width={1070}
            height={737}
            decoding="async"
          />
          <p className="font-display text-2xl font-bold tracking-tight text-white">
            {siteContent.brandPublicName}
          </p>
          <p className="text-base text-white/80">{contact.professionalName}</p>
          <p className="font-display text-xl font-bold text-brand-orange sm:text-2xl">
            {contact.creci}
          </p>
          <p className="max-w-sm text-base leading-relaxed text-white/65">
            {siteContent.footer.blurb}
          </p>
        </div>

        <nav aria-label="Catálogo no rodapé">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">
            Catálogo
          </p>
          <ul className="flex flex-col">
            {footerCatalogLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center text-base font-semibold text-white no-underline underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            {footerPageLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center text-sm text-white/55 no-underline underline-offset-4 hover:text-white/80 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">
            Contato
          </p>
          <ul className="flex flex-col">
            <li>
              {footerWhatsAppHref ? (
                <DemoSafeLink
                  href={footerWhatsAppHref}
                  aria-label="WhatsApp"
                  className="inline-flex min-h-11 items-center text-base text-white/90 no-underline underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
                >
                  WhatsApp
                </DemoSafeLink>
              ) : (
                <span className="inline-flex min-h-11 items-center text-base text-white/55">
                  WhatsApp
                </span>
              )}
            </li>
            <li>
              <DemoSafeLink
                href={contact.instagramUrl}
                aria-label="Instagram"
                className="inline-flex min-h-11 items-center text-base text-white/90 no-underline underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
              >
                Instagram
              </DemoSafeLink>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="ds-container flex flex-col gap-2 py-4 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between sm:py-5">
          <div className="flex max-w-2xl flex-col gap-1.5">
            <p>
              © {year} {siteContent.brandPublicName}. {siteContent.footer.rights}
            </p>
            <p className="text-white/35">
              {siteContent.footer.portfolioDisclaimer}
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center text-white/35 no-underline underline-offset-2 hover:text-white/60 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange sm:min-h-0"
          >
            Área administrativa
          </Link>
        </div>
      </div>
    </footer>
  );
}
