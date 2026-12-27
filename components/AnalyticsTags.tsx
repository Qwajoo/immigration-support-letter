"use client";

import { useEffect, useRef } from "react";
import siteConfig from "../lib/site-config.json";

type PlausibleTag = { src?: string; domain?: string };
type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: PlausibleTag;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

export default function AnalyticsTags() {
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags;
    if (!tags || typeof tags !== "object") return;
    loaded.current = true;

    const hasScript = (prefix: string) =>
      Array.from(document.scripts).some((el) => (el.getAttribute("src") || "").startsWith(prefix));

    const appendScript = (src: string, attrs?: Record<string, string>) => {
      if (hasScript(src)) return;
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      if (attrs) {
        for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      }
      document.head.appendChild(el);
    };

    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4) {
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag !== "function") {
        window.gtag = function () {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push(arguments);
        };
      }
      window.gtag("js", new Date());
      window.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    const clarity = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarity) {
      if (typeof window.clarity !== "function") {
        const queue: unknown[] = [];
        const fn = (...args: unknown[]) => {
          fn.q = fn.q || [];
          fn.q.push(args);
        };
        fn.q = queue;
        window.clarity = fn;
      }
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cloudflare) {
      const src = "https://static.cloudflareinsights.com/beacon.min.js";
      if (!hasScript(src)) {
        const el = document.createElement("script");
        el.src = src;
        el.defer = true;
        el.async = true;
        el.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
        document.head.appendChild(el);
      }
    }

    const plausibleSrc = typeof tags.plausible?.src === "string" ? tags.plausible.src.trim() : "";
    const plausibleDomain = typeof tags.plausible?.domain === "string" ? tags.plausible.domain.trim() : "";
    if (plausibleSrc && plausibleDomain) {
      try {
        if (new URL(plausibleSrc).protocol === "https:") {
          const src = plausibleSrc;
          if (!hasScript(src)) {
            const el = document.createElement("script");
            el.src = src;
            el.defer = true;
            el.async = true;
            el.setAttribute("data-domain", plausibleDomain);
            document.head.appendChild(el);
          }
        }
      } catch {
        // Skip an invalid Plausible script URL.
      }
    }
  }, []);

  return null;
}
