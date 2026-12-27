"use client";

import { useEffect } from "react";
import siteConfig from "@/lib/site-config.json";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string } | null;
};

/**
 * Loads the owner's configured analytics tags once, only on a production build.
 * Renders no markup; vendor bootstraps run as ordinary code in the effect.
 */
export function ProductionAnalytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (w.__shipsiteAnalyticsTagsLoaded) return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags;
    if (!tags) return;
    w.__shipsiteAnalyticsTagsLoaded = true;

    const appendScript = (src: string, configure?: (el: HTMLScriptElement) => void) => {
      for (let i = 0; i < document.scripts.length; i += 1) {
        if (document.scripts[i].src === src) return;
      }
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      if (configure) configure(el);
      document.head.appendChild(el);
    };

    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    const clarityId = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarityId) {
      w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`);
    }

    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", (el) => {
        el.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
      });
    }

    const plausible = tags.plausible;
    if (plausible?.src && plausible.domain) {
      try {
        if (new URL(plausible.src).protocol === "https:") {
          const src = plausible.src;
          const domain = plausible.domain;
          appendScript(src, (el) => {
            el.async = false;
            el.defer = true;
            el.setAttribute("data-domain", domain);
          });
        }
      } catch {
        // Skip an invalid Plausible URL.
      }
    }
  }, []);

  return null;
}
