"use client";

import { useEffect } from "react";
import siteConfigJson from "@/lib/site-config.json";

type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string } | null;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfigJson as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags;
    if (!tags) return;

    const existing = new Set(
      Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]")).map((s) => s.src),
    );
    const appended = new Set<string>();

    const addScript = (src: string, attrs: Record<string, string> = {}) => {
      if (!src || appended.has(src)) return;
      const probe = document.createElement("script");
      probe.src = src;
      if (existing.has(probe.src)) return;
      appended.add(src);
      existing.add(probe.src);
      probe.async = true;
      for (const [key, value] of Object.entries(attrs)) probe.setAttribute(key, value);
      document.head.appendChild(probe);
    };

    if (typeof tags.ga4 === "string" && tags.ga4) {
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag !== "function") {
        window.gtag = function () {
          // eslint-disable-next-line prefer-rest-params
          window.dataLayer!.push(arguments);
        };
      }
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    if (typeof tags.clarity === "string" && tags.clarity) {
      if (typeof window.clarity !== "function") {
        window.clarity = function () {
          // eslint-disable-next-line prefer-rest-params
          (window.clarity!.q = window.clarity!.q || []).push(arguments);
        } as Window["clarity"];
      }
      addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    if (typeof tags.gtm === "string" && tags.gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    if (typeof tags.cloudflare === "string" && tags.cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    if (tags.plausible && typeof tags.plausible.src === "string" && tags.plausible.src) {
      try {
        if (new URL(tags.plausible.src).protocol === "https:") {
          addScript(tags.plausible.src, tags.plausible.domain ? { "data-domain": tags.plausible.domain } : {});
        }
      } catch {
        // Skip invalid Plausible script URLs.
      }
    }
  }, []);

  return null;
}
