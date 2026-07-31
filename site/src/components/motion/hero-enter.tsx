"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Adds .is-ready after mount so CSS hero stagger runs once.
 * Visible by default; motion hide only under html.motion-ready (aligned with Reveal / 2.3C).
 */
export function HeroEnter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    document.documentElement.classList.add("motion-ready");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-ready");
      return;
    }
    const id = requestAnimationFrame(() => {
      el.classList.add("is-ready");
    });
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div ref={ref} className={cn("hero-enter", className)}>
      {children}
    </div>
  );
}
