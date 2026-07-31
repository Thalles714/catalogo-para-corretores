import { Reveal } from "@/components/motion/reveal";
import { DemoSafeLink } from "@/components/site/demo-contact-notice";
import { WhatsAppButton } from "@/components/ui";
import { contact } from "@/data/contact";
import { siteContent } from "@/data/site-content";

export function HomeTrust() {
  const c = siteContent.home.trust;

  return (
    <Reveal
      as="section"
      className="section-editorial bg-paper"
      aria-labelledby="trust-title"
    >
      <div className="ds-container">
        <div className="max-w-2xl">
          <p className="ds-label text-brand-green">{c.eyebrow}</p>
          <h2
            id="trust-title"
            className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink text-pretty sm:text-4xl"
          >
            {c.headline}
          </h2>
          <p className="mt-4 max-w-xl text-base text-ink-muted sm:text-lg">
            {c.body}
          </p>
        </div>

        <dl className="mt-10 grid gap-0 border-y border-line sm:grid-cols-3">
          {c.facts.map((fact) => (
            <div
              key={fact.label}
              className="border-b border-line py-6 last:border-b-0 sm:border-b-0 sm:border-r sm:border-line sm:px-6 sm:first:pl-0 sm:last:border-r-0 sm:last:pr-0 sm:py-7"
            >
              <dt className="text-sm text-ink-muted">{fact.label}</dt>
              <dd className="mt-2 font-display-safe text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-0 flex flex-col gap-0 border-b border-line sm:flex-row">
          <div className="flex-1 border-b border-line py-6 sm:border-b-0 sm:border-r sm:border-line sm:py-7 sm:pr-6">
            <p className="text-sm text-ink-muted">WhatsApp</p>
            <p className="mt-2 text-base font-semibold text-ink sm:text-lg">
              {contact.whatsappDisplay}
            </p>
          </div>
          <div className="flex-1 py-6 sm:py-7 sm:pl-6">
            <p className="text-sm text-ink-muted">Instagram</p>
            <DemoSafeLink
              href={contact.instagramUrl}
              className="mt-2 inline-flex min-h-11 items-center text-base font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green sm:text-lg"
            >
              {contact.instagramHandle}
            </DemoSafeLink>
          </div>
        </div>

        <div className="mt-8">
          <WhatsAppButton
            size="md"
            source="home-trust"
            genericMessage={siteContent.whatsapp.contact}
            className="w-full sm:w-auto"
          >
            {siteContent.cta.whatsapp}
          </WhatsAppButton>
        </div>
      </div>
    </Reveal>
  );
}

export function HomeAbout() {
  const c = siteContent.home.about;

  return (
    <Reveal
      as="section"
      id="sobre"
      className="section-editorial border-t border-line"
      aria-labelledby="about-title"
    >
      <div className="ds-container grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)] lg:items-start lg:gap-16">
        <div className="max-w-xl">
          <h2
            id="about-title"
            className="font-display text-3xl font-semibold tracking-tight text-ink text-pretty sm:text-4xl"
          >
            {c.title}
          </h2>
          <p className="mt-5 text-base text-ink-muted sm:text-lg">{c.body}</p>
          <p className="mt-4 text-base text-ink-muted sm:text-lg">
            {c.bodySecondary}
          </p>
        </div>

        <aside
          className="border-t border-line pt-6 lg:border-t-0 lg:border-l lg:border-line lg:pl-10 lg:pt-1"
          aria-label="Identificação profissional"
        >
          <p className="font-display text-2xl font-semibold tracking-tight text-ink">
            {contact.professionalName}
          </p>
          <dl className="mt-5 space-y-4 text-base">
            <div>
              <dt className="text-sm text-ink-muted">Registro informado</dt>
              <dd className="mt-1 font-medium text-ink">{contact.creci}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-muted">Atuação</dt>
              <dd className="mt-1 font-medium text-ink">{contact.areaServed}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-muted">WhatsApp</dt>
              <dd className="mt-1 font-medium text-ink">
                {contact.whatsappDisplay}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-muted">Instagram</dt>
              <dd className="mt-1">
                <DemoSafeLink
                  href={contact.instagramUrl}
                  className="inline-flex min-h-11 items-center font-medium text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                >
                  {contact.instagramHandle}
                </DemoSafeLink>
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </Reveal>
  );
}
