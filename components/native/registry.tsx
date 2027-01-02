import type { ComponentType } from "react";

import { normalizeRoutePath, siteConfig, type Route, type SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { HardshipPage } from "./HardshipPage";
import { HomePage } from "./HomePage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./CookiesPage";
import { PricingPage } from "./PricingPage";
import { BonaFideMarriageAffidavitPage } from "./BonaFideMarriageAffidavitPage";
import { AffidavitOfRelationshipPage } from "./AffidavitOfRelationshipPage";
import { I751LetterOfSupportPage } from "./I751LetterOfSupportPage";
import { I751RfeBonaFideMarriageAffidavitPage } from "./I751RfeBonaFideMarriageAffidavitPage";
import { PrivacyPage } from "./PrivacyPage";
import { RefundPage } from "./RefundPage";
import { TermsPage } from "./TermsPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const I751_RFE_AFFIDAVIT_ROUTE: Route = {
  path: "/i-751-rfe-bona-fide-marriage-affidavit/",
  contentKey: "i-751-rfe-bona-fide-marriage-affidavit",
  title: "I-751 RFE Bona Fide Marriage Affidavit — Response Draft Builder",
  description:
    "Draft a third-party marriage affidavit for an I-751 Request for Evidence with guided prompts, a § 1746 declaration, and one-time PDF or DOCX export.",
  index: true,
  canonical: "/i-751-rfe-bona-fide-marriage-affidavit/",
  navLabel: "I-751 RFE Affidavit",
  routeArchetype: "tool",
  lastModified: "2027-01-02",
};

// Keep route resolution, static params, and PageRenderer's route contract in
// sync even when site-config.json was not regenerated for this preset page.
if (!siteConfig.routes.some((r) => normalizeRoutePath(r.path) === normalizeRoutePath(I751_RFE_AFFIDAVIT_ROUTE.path))) {
  siteConfig.routes.push(I751_RFE_AFFIDAVIT_ROUTE);
}

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/new-page/": HardshipPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/bona-fide-marriage-affidavit/": BonaFideMarriageAffidavitPage,
  "/affidavit-of-relationship-for-immigration/": AffidavitOfRelationshipPage,
  "/i-751-letter-of-support/": I751LetterOfSupportPage,
  "/i-751-rfe-bona-fide-marriage-affidavit/": I751RfeBonaFideMarriageAffidavitPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/refund-policy/": RefundPage,
  "/terms/": TermsPage,
};

