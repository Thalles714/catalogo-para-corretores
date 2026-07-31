import { HeroEnter } from "@/components/motion/hero-enter";
import { ButtonSweep } from "@/components/ui/button-sweep";
import { siteContent } from "@/data/site-content";

/**
 * Editorial typographic hero — Part 2.3D.
 * Server Component; light paper field; no media / pointer / Client media shell.
 */
export function HomeHero() {
  const c = siteContent.home.hero;

  return (
    <section
      className="hero-editorial relative isolate bg-paper text-ink"
      aria-labelledby="home-hero-title"
      data-hero-theme="light"
    >
      <div className="relative ds-container flex min-h-0 flex-col py-10 sm:py-12 lg:min-h-[clamp(62vh,68vh,72vh)] lg:py-12">
        <HeroEnter className="hero-editorial__stage flex flex-1 flex-col gap-8 sm:gap-10 lg:gap-0">
          <div className="hero-editorial__meta order-1 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6 lg:mb-10">
            <p className="ds-label text-brand-orange">{c.eyebrow}</p>
            <p className="hero-editorial__meta-aside hidden text-right text-xs leading-snug text-ink-muted sm:block sm:max-w-[16rem]">
              <span className="block">{c.metaAside.line1}</span>
              <span className="block">{c.metaAside.line2}</span>
            </p>
          </div>

          <h1
            id="home-hero-title"
            className="hero-editorial__title order-2 max-w-[min(100%,52rem)] font-display font-bold tracking-tight text-ink lg:mb-8"
          >
            <span className="hero-editorial__title-stack hero-editorial__title-stack--default">
              {c.displayLines.map((line) => (
                <span key={line} className="hero-editorial__title-line">
                  {line}
                </span>
              ))}
            </span>
            <span
              className="hero-editorial__title-stack hero-editorial__title-stack--compact"
              aria-hidden="true"
            >
              {c.displayLinesCompact.map((line) => (
                <span key={line} className="hero-editorial__title-line">
                  {line}
                </span>
              ))}
            </span>
          </h1>

          <div className="hero-editorial__band order-3 mt-4 grid grid-cols-1 gap-6 border-t border-line pt-8 sm:mt-8 sm:grid-cols-12 sm:items-end sm:gap-8 lg:mt-auto lg:pt-10">
            <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:col-span-7 lg:col-span-8">
              {c.bandDescription}
            </p>
            <div className="flex flex-col gap-3 sm:col-span-5 sm:items-end lg:col-span-4">
              <ButtonSweep
                href={c.bandCta.href}
                variant="orange"
                size="lg"
                className="w-full shrink-0 sm:w-auto"
              >
                {c.bandCta.label}
              </ButtonSweep>
              <p className="text-xs leading-snug text-ink-muted sm:hidden">
                {c.metaAside.line1}
                <span aria-hidden> · </span>
                {c.metaAside.line2}
              </p>
            </div>
          </div>
        </HeroEnter>
      </div>
    </section>
  );
}
