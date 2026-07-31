import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { siteContent } from "@/data/site-content";
import { cn } from "@/lib/cn";

function SegmentPanel({
  href,
  title,
  description,
  categories,
  accent,
  coverUrl,
}: {
  href: string;
  title: string;
  description: string;
  categories: readonly string[];
  accent: "machine" | "rural";
  coverUrl?: string | null;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-h-[16rem] flex-col justify-end overflow-hidden p-6 sm:min-h-[18rem] sm:p-8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand-green",
        accent === "machine" && "bg-machine-soft text-ink",
        accent === "rural" && "bg-rural-soft text-ink",
      )}
    >
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-35 transition-[transform,opacity] duration-[var(--duration-slow)] ease-[var(--ease-standard)] group-hover:scale-[var(--motion-hover-scale)] group-hover:opacity-45 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      ) : (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 opacity-80",
            accent === "machine" ? "graphic-machine" : "graphic-rural",
          )}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-paper/95 via-paper/70 to-transparent" />
      <div className="relative flex flex-col gap-3">
        <p
          className={cn(
            "ds-label",
            accent === "machine" ? "text-machine" : "text-rural",
          )}
        >
          {accent === "machine" ? "Segmento" : "Patrimônio rural"}
        </p>
        <h3 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h3>
        <p className="max-w-md text-sm text-ink-muted sm:text-base">
          {description}
        </p>
        <p className="text-sm text-ink-muted">
          {categories.join(" · ")}
        </p>
        <p
          className={cn(
            "mt-2 inline-flex items-center gap-2 text-sm font-semibold transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)] group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0",
            accent === "machine" ? "text-machine" : "text-rural",
          )}
        >
          Ir ao catálogo
          <span aria-hidden>→</span>
        </p>
      </div>
    </Link>
  );
}

export function HomeSegments({
  machineCoverUrl,
  ruralCoverUrl,
}: {
  machineCoverUrl?: string | null;
  ruralCoverUrl?: string | null;
}) {
  const c = siteContent.home.segments;

  return (
    <Reveal as="section" className="border-y border-line" aria-labelledby="segments-title">
      <div className="ds-container section-compact">
        <div className="mb-6 max-w-2xl">
          <h2
            id="segments-title"
            className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
          >
            {c.title}
          </h2>
          <p className="mt-2 text-ink-muted">{c.description}</p>
        </div>
      </div>
      <div className="grid lg:grid-cols-2">
        <SegmentPanel
          href={c.rural.href}
          title={c.rural.title}
          description={c.rural.description}
          categories={c.rural.bullets}
          accent="rural"
          coverUrl={ruralCoverUrl}
        />
        <SegmentPanel
          href={c.machine.href}
          title={c.machine.title}
          description={c.machine.description}
          categories={c.machine.bullets}
          accent="machine"
          coverUrl={machineCoverUrl}
        />
      </div>
    </Reveal>
  );
}
