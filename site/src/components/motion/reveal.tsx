"use client";

import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type RevealTag = "div" | "section" | "article";

type RevealProps = {
  children: ReactNode;
  className?: string;
  as?: RevealTag;
} & Omit<HTMLAttributes<HTMLElement>, "as" | "children" | "className">;

function shouldReveal(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 0;
  // Entered the viewport, or already scrolled past (avoids permanent empty gaps).
  return rect.top < vh - 24;
}

/**
 * Scroll reveal for Home narrative sections.
 *
 * Visibility contract (Part 2.3C):
 * - SSR / no JS: always visible (no motion-ready gate).
 * - After mount: `html.motion-ready` enables pre-reveal hide only via data-state.
 * - IntersectionObserver + scroll/resize fallback flip to visible.
 * - prefers-reduced-motion: final visible state immediately.
 * - Scrolled-past sections also resolve to visible (no stuck opacity: 0 gaps).
 */
export function Reveal({
  children,
  className,
  as: Tag = "div",
  ...rest
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    document.documentElement.classList.add("motion-ready");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.state = "visible";
      return;
    }

    let done = false;
    let io: IntersectionObserver | null = null;
    let listening = false;

    const onScroll = () => {
      if (shouldReveal(el)) show();
    };

    const show = () => {
      if (done) return;
      done = true;
      el.dataset.state = "visible";
      io?.disconnect();
      if (listening) {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll);
        listening = false;
      }
    };

    if (shouldReveal(el)) {
      show();
      return;
    }

    el.dataset.state = "hidden";

    io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) show();
      },
      { root: null, rootMargin: "0px 0px -24px 0px", threshold: 0 },
    );
    io.observe(el);

    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onScroll, { passive: true });
    listening = true;

    // Catch IO initial-callback misses (embedded browsers / capture jumps).
    const raf = requestAnimationFrame(() => {
      onScroll();
    });

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      if (listening) {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll);
      }
    };
  }, []);

  return (
    <Tag
      ref={ref as never}
      data-reveal=""
      className={cn("reveal", className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
