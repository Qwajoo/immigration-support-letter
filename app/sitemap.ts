import type { MetadataRoute } from "next";
import { absoluteSiteUrl, localePublicPath, normalizeRoutePath, siteConfig, type Route } from "../lib/site-config";

export const dynamic = "force-static";

const EXTRA_ROUTES: Route[] = [
  {
    path: "/i-751-rfe-bona-fide-marriage-affidavit/",
    contentKey: "i-751-rfe-bona-fide-marriage-affidavit",
    title: "I-751 RFE Bona Fide Marriage Affidavit — Response Draft Builder",
    description:
      "Draft a third-party marriage affidavit for an I-751 Request for Evidence with guided prompts, a § 1746 declaration, and one-time PDF or DOCX export.",
    index: true,
    canonical: "/i-751-rfe-bona-fide-marriage-affidavit/",
    navLabel: "I-751 RFE Affidavit",
    lastModified: "2027-01-02",
  },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [...siteConfig.routes];
  for (const extra of EXTRA_ROUTES) {
    if (!routes.some((route) => normalizeRoutePath(route.path) === normalizeRoutePath(extra.path))) {
      routes.push(extra);
    }
  }
  const primary: MetadataRoute.Sitemap = routes.filter((route) => route.index !== false).map((route) => ({
    url: absoluteSiteUrl(route.path === "/" ? "/" : route.path),
    // The page's own last content change (written when its words are), never the build time.
    ...(route.lastModified ? { lastModified: route.lastModified } : {}),
    changeFrequency: route.path === "/" ? "weekly" : "monthly",
    priority: route.path === "/" ? 1 : 0.7,
  }));
  // Locale pages ship in the same sitemap under their public /{code}/ paths;
  // a site without locales contributes nothing here.
  const locales: MetadataRoute.Sitemap = (siteConfig.locales ?? []).flatMap((locale) =>
    locale.routes.filter((route) => route.index !== false).map((route) => ({
      url: absoluteSiteUrl(localePublicPath(locale.code, route.path)),
      ...(route.lastModified ? { lastModified: route.lastModified } : {}),
      changeFrequency: normalizeRoutePath(route.path) === "/" ? "weekly" as const : "monthly" as const,
      priority: normalizeRoutePath(route.path) === "/" ? 0.8 : 0.6,
    })));
  return [...primary, ...locales];
}
