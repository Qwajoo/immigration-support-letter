"use client";

import { useEffect } from "react";
import { isPreviewDeployment, siteConfig } from "@/lib/site-config";

type Tags = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string } | null;
};

export function AnalyticsTags() {
  useEffect(() => {
    if (isPreviewDeployment()) return;
    const tags = (siteConfig as { analyticsTags?: Tags }).analyticsTags;
    if (!tags) return;
    const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] };
    const loaded = new Set<string>();
    const addScript = (src: string, attrs: Record<string, string>) => {
      if (!src || loaded.has(src)) return;
      loaded.add(src);
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
      document.head.appendChild(s);
    };

    if (tags.gtm && typeof tags.gtm === "string") {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(tags.gtm), {});
    }
    if (tags.ga4 && typeof tags.ga4 === "string") {
      w.dataLayer = w.dataLayer || [];
      if (typeof w.gtag !== "function") {
        w.gtag = function () {
          // eslint-disable-next-line prefer-rest-params
          (w.dataLayer as unknown[]).push(arguments);
        };
      }
      addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(tags.ga4), {});
      (w.gtag as (...args: unknown[]) => void)("js", new Date());
      (w.gtag as (...args: unknown[]) => void)("config", tags.ga4);
    }
    if (tags.clarity && typeof tags.clarity === "string") {
      if (typeof w.clarity !== "function") {
        const q: unknown[] = [];
        const fn = function () {
          // eslint-disable-next-line prefer-rest-params
          q.push(arguments);
        } as (...args: unknown[]) => void;
        (fn as unknown as { q: unknown[] }).q = q;
        w.clarity = fn;
      }
      addScript("https://www.clarity.ms/tag/" + encodeURIComponent(tags.clarity), {});
    }
    if (tags.plausible && typeof tags.plausible.src === "string" && tags.plausible.src) {
      if (typeof w.plausible !== "function") {
        const fn = function () {
          // eslint-disable-next-line prefer-rest-params
          (fn as unknown as { q: unknown[] }).q.push(arguments);
        } as (...args: unknown[]) => void;
        (fn as unknown as { q: unknown[] }).q = [];
        w.plausible = fn;
      }
      try {
        const u = new URL(tags.plausible.src);
        if (u.protocol === "https:" && tags.plausible.domain) {
          addScript(tags.plausible.src, { "data-domain": tags.plausible.domain });
        }
      } catch {
        // Invalid Plausible URL: skip.
      }
    }
    if (tags.cloudflare && typeof tags.cloudflare === "string") {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }
  }, []);

  return null;
}
