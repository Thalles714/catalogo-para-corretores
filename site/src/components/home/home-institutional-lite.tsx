import { contact } from "@/data/contact";
import { siteContent } from "@/data/site-content";

/** Compact institutional band — editorial, no card chrome. */
export function HomeInstitutionalLite() {
  const about = siteContent.home.about;

  return (
    <section
      id="sobre"
      aria-labelledby="home-about-lite"
      className="section-editorial section-field border-b border-line/70"
    >
      <div className="ds-container max-w-3xl">
        <h2
          id="home-about-lite"
          className="text-3xl font-bold tracking-tight text-ink sm:text-4xl"
        >
          {about.title}
        </h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
          {about.body}
        </p>
        <dl className="mt-10 grid gap-6 border-t border-line/80 pt-8 sm:grid-cols-3 sm:gap-8">
          <div>
            <dt className="text-sm font-semibold uppercase tracking-[0.06em] text-ink-muted">
              Profissional
            </dt>
            <dd className="mt-2 text-lg font-semibold text-ink">
              {contact.professionalName}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold uppercase tracking-[0.06em] text-ink-muted">
              Registro
            </dt>
            <dd className="mt-2 text-lg font-semibold text-brand-orange">
              {contact.creci}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold uppercase tracking-[0.06em] text-ink-muted">
              Atuação
            </dt>
            <dd className="mt-2 text-lg font-semibold text-ink">
              {contact.areaServed}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
