"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import {
  appendClgAttributionToUrl,
  captureClgAttributionFromLocation,
  readStoredClgAttribution,
} from "@/lib/clg-attribution";

/**
 * Lightweight zero-PII CLG attribution continuity tracker.
 * Captures `utm_source=xworktech_content&utm_medium=house_ad` parameters into
 * `sessionStorage` + non-"session" cookie `xw_clg_attr`, and propagates them
 * onto outbound `/register` and `/login` CTA links without touching CF cache.
 */
export function ClgAttributionTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname?.startsWith("/email")) return;
    captureClgAttributionFromLocation();
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;

      const attribution = readStoredClgAttribution();
      if (!attribution) return;

      const decorated = appendClgAttributionToUrl(
        rawHref,
        attribution,
        window.location.origin,
      );
      if (decorated !== rawHref) {
        anchor.setAttribute("href", decorated);
      }
    };

    document.addEventListener("click", handleClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
    };
  }, []);

  return null;
}
