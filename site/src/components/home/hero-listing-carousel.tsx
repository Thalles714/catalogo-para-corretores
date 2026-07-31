"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type TransitionEvent,
} from "react";
import { ButtonSweep } from "@/components/ui/button-sweep";
import { interceptDemoOutboundClick } from "@/components/site/demo-contact-notice";
import type { HomeHeroSlide } from "@/lib/listings/home-hero";
import { cn } from "@/lib/cn";
import {
  DEMO_PORTFOLIO,
  isDemoBlockedHref,
} from "@/lib/demo-portfolio";
import {
  getSearchOpenServerSnapshot,
  getSearchOpenSnapshot,
  subscribeSearchOpen,
} from "@/lib/ui/search-open-store";

/** Dwell time per face (reading). Transition duration is separate. */
export const HERO_AUTOPLAY_MS = 6000;

/** Horizontal face transition (ms) — within 550–750. */
export const HERO_TRANSITION_MS = 650;

/** Brief delay after search closes before autoplay resumes. */
const SEARCH_RESUME_DELAY_MS = 450;

/** Placeholder crop — face 1 rural (left weight) / face 2 machine (right weight). */
const HERO_IMAGE_OBJECT = {
  rural: "object-cover object-[16%_center] sm:object-[18%_center] lg:object-left",
  machine:
    "object-cover object-[84%_center] sm:object-[82%_center] lg:object-right",
} as const;

const arrowClass =
  "pointer-events-auto inline-flex size-11 items-center justify-center border border-white/85 bg-transparent text-white transition-[background-color,border-color] duration-[var(--motion-base)] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none";

function subscribeReducedMotion(onStoreChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

function useSearchOpen() {
  return useSyncExternalStore(
    subscribeSearchOpen,
    getSearchOpenSnapshot,
    getSearchOpenServerSnapshot,
  );
}

function ChevronLeft({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14.5 6.5 9 12l5.5 5.5" />
    </svg>
  );
}

function ChevronRight({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9.5 6.5 15 12l-5.5 5.5" />
    </svg>
  );
}

function layoutAlign(layout: HomeHeroSlide["layout"]) {
  if (layout === "right_content") return "right" as const;
  if (layout === "center_content") return "center" as const;
  return "left" as const;
}

/**
 * Full-bleed Home Destaques — exactly two cube faces.
 * Pendulum motion only (no infinite carousel clone).
 * Both arrows flip to the other face; CSS translate direction follows physics.
 */
export function HeroListingCarousel({ slides }: { slides: HomeHeroSlide[] }) {
  const count = slides.length;
  const [faceIndex, setFaceIndex] = useState(0);
  const [isMoving, setIsMoving] = useState(false);
  const [progressEpoch, setProgressEpoch] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const searchOpen = useSearchOpen();
  const [postSearchHold, setPostSearchHold] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const flipRef = useRef<() => void>(() => {});
  const settleLockRef = useRef(false);

  const activeIndex = count > 0 ? faceIndex % count : 0;
  const current = count > 0 ? slides[activeIndex]! : null;
  // Autoplay never pauses on hover/focus — only search overlay and reduced-motion.
  const paused = reducedMotion || searchOpen || postSearchHold;

  const bumpProgress = useCallback(() => {
    setProgressEpoch((n) => n + 1);
  }, []);

  const settleAfterMove = useCallback(() => {
    if (settleLockRef.current) return;
    settleLockRef.current = true;
    setIsMoving(false);
    bumpProgress();
    queueMicrotask(() => {
      settleLockRef.current = false;
    });
  }, [bumpProgress]);

  const beginMove = useCallback(() => {
    settleLockRef.current = false;
    setIsMoving(true);
  }, []);

  /** Flip to the other face — both arrows and timer use this. */
  const flipFace = useCallback(() => {
    if (count !== 2 || isMoving) return;
    if (reducedMotion) {
      setFaceIndex((i) => (i === 0 ? 1 : 0));
      bumpProgress();
      return;
    }
    beginMove();
    setFaceIndex((i) => (i === 0 ? 1 : 0));
  }, [count, isMoving, reducedMotion, bumpProgress, beginMove]);

  const goToFace = useCallback(
    (index: number) => {
      if (count !== 2 || isMoving) return;
      const next = index === 0 || index === 1 ? index : 0;
      if (next === faceIndex) {
        bumpProgress();
        return;
      }
      if (reducedMotion) {
        setFaceIndex(next);
        bumpProgress();
        return;
      }
      beginMove();
      setFaceIndex(next);
    },
    [count, isMoving, faceIndex, reducedMotion, bumpProgress, beginMove],
  );

  useEffect(() => {
    flipRef.current = flipFace;
  }, [flipFace]);

  useEffect(() => {
    if (searchOpen) {
      const arm = window.setTimeout(() => setPostSearchHold(true), 0);
      return () => window.clearTimeout(arm);
    }
    const release = window.setTimeout(
      () => setPostSearchHold(false),
      SEARCH_RESUME_DELAY_MS,
    );
    return () => window.clearTimeout(release);
  }, [searchOpen]);

  const wasPausedRef = useRef(false);
  useEffect(() => {
    if (paused) {
      wasPausedRef.current = true;
      return;
    }
    if (wasPausedRef.current) {
      wasPausedRef.current = false;
      bumpProgress();
    }
  }, [paused, bumpProgress]);

  useEffect(() => {
    if (count !== 2) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest?.("#home-hero")) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        flipFace();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, flipFace]);

  useEffect(() => {
    if (count !== 2) return;
    if (paused || isMoving || reducedMotion) return;

    const id = window.setTimeout(() => {
      flipRef.current();
    }, HERO_AUTOPLAY_MS);
    return () => window.clearTimeout(id);
  }, [count, paused, isMoving, reducedMotion, progressEpoch]);

  const onTrackTransitionEnd = useCallback(
    (e: TransitionEvent<HTMLDivElement>) => {
      if (e.propertyName !== "transform") return;
      settleAfterMove();
    },
    [settleAfterMove],
  );

  useEffect(() => {
    if (!isMoving || reducedMotion) return;
    const id = window.setTimeout(() => {
      if (settleLockRef.current) return;
      settleAfterMove();
    }, HERO_TRANSITION_MS + 100);
    return () => window.clearTimeout(id);
  }, [isMoving, reducedMotion, settleAfterMove]);

  if (!current) {
    return (
      <section
        id="home-hero"
        data-home-hero
        aria-label="Destaques da Home"
        className="relative -mt-[var(--header-height,4.5rem)] flex min-h-[min(88vh,40rem)] items-end bg-ink pt-[var(--header-height,4.5rem)] text-white"
      >
        <div className="absolute inset-0 graphic-field opacity-40" aria-hidden />
        <div className="ds-container relative z-[1] w-full pb-16 pt-24 sm:pb-20">
          <p className="text-sm font-medium uppercase tracking-wide text-white/70">
            Piauí Tratores
          </p>
          <h1 className="mt-3 max-w-xl font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            Imóveis rurais e máquinas no Piauí
          </h1>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={heroRef}
      id="home-hero"
      data-home-hero
      data-hero-mode="cube-faces"
      data-hero-autoplay={
        !reducedMotion && count === 2 ? String(HERO_AUTOPLAY_MS) : "off"
      }
      data-hero-transition={String(HERO_TRANSITION_MS)}
      tabIndex={0}
      aria-roledescription="destaques"
      aria-label="Destaques da Home"
      className="relative -mt-[var(--header-height,4.5rem)] min-h-[min(92vh,48rem)] overflow-hidden bg-ink pt-[var(--header-height,4.5rem)] text-white outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
      style={
        {
          "--hero-autoplay-ms": `${HERO_AUTOPLAY_MS}ms`,
        } as CSSProperties
      }
    >
      <div className="absolute inset-0 overflow-hidden">
        <div
          className={cn(
            "flex h-full will-change-transform",
            !reducedMotion &&
              "transition-transform ease-[cubic-bezier(0.22,0.8,0.28,1)] motion-reduce:transition-none",
          )}
          style={{
            width: `${Math.max(count, 1) * 100}%`,
            transform: `translate3d(-${activeIndex * (100 / Math.max(count, 1))}%, 0, 0)`,
            transitionDuration: reducedMotion ? "0ms" : `${HERO_TRANSITION_MS}ms`,
          }}
          onTransitionEnd={onTrackTransitionEnd}
        >
          {slides.map((slide, i) => (
            <HeroSlidePanel
              key={slide.id}
              slide={slide}
              panelCount={Math.max(count, 1)}
              priority={i === 0 || i === activeIndex}
            />
          ))}
        </div>
      </div>

      {count === 2 ? (
        <p
          className="pointer-events-none absolute right-4 top-[calc(var(--header-height,4.5rem)+0.75rem)] z-[2] text-xs tabular-nums tracking-wide sm:right-6 sm:top-[calc(var(--header-height,4.5rem)+1rem)] sm:text-sm"
          aria-live="polite"
        >
          <span className="font-semibold text-white">{activeIndex + 1}</span>
          <span className="font-normal text-white/45"> / {count}</span>
        </p>
      ) : null}

      {count === 2 ? (
        <>
          <div className="pointer-events-none absolute inset-y-0 left-0 z-[2] flex items-center pl-2 sm:pl-4 lg:pl-5">
            <button
              type="button"
              className={arrowClass}
              aria-label="Alternar destaque"
              onClick={() => flipFace()}
            >
              <ChevronLeft className="size-5" />
            </button>
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 z-[2] flex items-center pr-2 sm:pr-4 lg:pr-5">
            <button
              type="button"
              className={arrowClass}
              aria-label="Alternar destaque"
              onClick={() => flipFace()}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </>
      ) : null}

      {count === 2 ? (
        <div
          className="absolute inset-x-0 bottom-0 z-[2] flex justify-center pb-6 sm:pb-8"
          role="tablist"
          aria-label="Destaques"
        >
          <div className="flex items-center gap-2 sm:gap-2.5">
            {slides.map((slide, i) => {
              const selected = i === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Destaque ${i + 1}`}
                  className="group inline-flex min-h-11 items-center justify-center px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  onClick={() => goToFace(i)}
                >
                  <span
                    className={cn(
                      "hero-rail relative block h-px w-8 overflow-hidden rounded-full sm:w-10",
                      selected
                        ? "bg-white/35"
                        : "bg-white/20 group-hover:bg-white/30",
                    )}
                    aria-hidden
                  >
                    {selected && !reducedMotion && !isMoving ? (
                      <span
                        key={`${slide.id}-${progressEpoch}`}
                        className={cn(
                          "hero-rail-progress absolute inset-y-0 left-0 w-full origin-left bg-white/85",
                          paused && "hero-rail-progress--paused",
                        )}
                      />
                    ) : selected ? (
                      <span className="absolute inset-0 bg-white/85" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function HeroSlidePanel({
  slide,
  panelCount,
  priority,
}: {
  slide: HomeHeroSlide;
  panelCount: number;
  priority?: boolean;
}) {
  const align = layoutAlign(slide.layout);

  return (
    <div
      className="relative h-full shrink-0"
      style={{ width: `${100 / panelCount}%` }}
      data-hero-layout={slide.layout}
    >
      <div className="absolute inset-0">
        <Image
          src={slide.imageUrl}
          alt={slide.imageAlt}
          fill
          priority={priority}
          className={HERO_IMAGE_OBJECT[slide.segment]}
          sizes="100vw"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-ink/45 via-ink/10 to-transparent"
          aria-hidden
        />
        <div
          className={cn(
            "absolute inset-0",
            align === "right"
              ? "bg-gradient-to-l from-ink/50 via-ink/20 to-ink/5"
              : align === "left"
                ? "bg-gradient-to-r from-ink/50 via-ink/20 to-ink/5"
                : "bg-gradient-to-t from-ink/55 via-ink/25 to-ink/10",
          )}
          aria-hidden
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/15 to-transparent sm:from-ink/60"
          aria-hidden
        />
      </div>

      <div className="relative z-[1] flex h-full min-h-[min(calc(92vh-var(--header-height,4.5rem)),44rem)] flex-col justify-end pb-16 sm:pb-20">
        {slide.isOnAir ? (
          <div
            className={cn(
              "ds-container relative w-full px-14 pb-6 pt-16 sm:px-16 sm:pb-8 sm:pt-20 lg:px-20",
            )}
          >
            <div
              className={cn(
                "relative flex max-w-xl flex-col gap-1.5 text-white sm:gap-2",
                align === "right" && "ml-auto items-end text-right",
                align === "center" && "mx-auto items-center text-center",
                align === "left" &&
                  "mx-auto items-center text-center sm:mx-0 sm:items-start sm:text-left",
              )}
            >
              {slide.eyebrow ? (
                <p className="text-sm font-medium uppercase tracking-[0.14em] text-white/85">
                  {slide.eyebrow}
                </p>
              ) : null}
              {slide.title.trim() ? (
                <h1 className="font-display text-[2.125rem] font-bold leading-[1.15] tracking-tight text-balance text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
                  {slide.title}
                </h1>
              ) : null}
              {slide.body ? (
                <p className="max-w-lg text-lg leading-snug text-white/90 sm:text-xl">
                  {slide.body}
                </p>
              ) : null}
              {slide.price ? (
                <p className="text-xl font-semibold tabular-nums tracking-tight text-white sm:text-2xl">
                  {slide.price}
                </p>
              ) : null}

              {slide.ctaEnabled && slide.href && slide.ctaLabel ? (
                <div className="pt-4 sm:pt-5">
                  {DEMO_PORTFOLIO && isDemoBlockedHref(slide.href) ? (
                    <ButtonSweep
                      href="#contato-demo"
                      variant="orange"
                      size="lg"
                      onClick={(event) =>
                        interceptDemoOutboundClick(event, slide.href)
                      }
                    >
                      {slide.ctaLabel}
                    </ButtonSweep>
                  ) : (
                    <ButtonSweep href={slide.href} variant="orange" size="lg">
                      {slide.ctaLabel}
                    </ButtonSweep>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
