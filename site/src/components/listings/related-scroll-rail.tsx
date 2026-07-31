"use client";

import {
  useCallback,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

/** Horizontal snap rail with arrow-key scroll when focused. No autoplay. */
export function RelatedScrollRail({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const delta = Math.round(el.clientWidth * 0.85);
    el.scrollBy({
      left: event.key === "ArrowRight" ? delta : -delta,
      behavior: "smooth",
    });
  }, []);

  return (
    <div
      ref={ref}
      className="mt-6 flex min-w-0 gap-4 overflow-x-auto overscroll-x-contain pb-2 [-ms-overflow-style:none] [scrollbar-width:thin] snap-x snap-mandatory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green md:hidden"
      tabIndex={0}
      role="list"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}
