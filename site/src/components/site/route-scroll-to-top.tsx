"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Next.js 16 App Router can keep the previous window scrollY across soft
 * navigations when the page segment leads with a sticky header (SiteHeader)
 * and/or CSS `scroll-behavior: smooth` without a successful scroll reset.
 *
 * Reset to top on pathname push/replace only:
 * - skip browser Back/Forward (popstate) so history restoration works
 * - skip when a hash is present so #catalogo / #sobre / etc. still land
 * - do not depend on searchParams (filters / pagination stay put)
 */
export function RouteScrollToTop() {
  const pathname = usePathname();
  const wasPopRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      wasPopRef.current = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useLayoutEffect(() => {
    if (wasPopRef.current) {
      wasPopRef.current = false;
      return;
    }

    const { hash } = window.location;
    if (hash.length > 1) {
      const id = decodeURIComponent(hash.slice(1));
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView();
        return;
      }
      // RSC/streaming: section may mount one frame later
      requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView();
      });
      return;
    }

    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
