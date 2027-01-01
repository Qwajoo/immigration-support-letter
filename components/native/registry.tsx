import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { HardshipPage } from "./HardshipPage";
import { HomePage } from "./HomePage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./CookiesPage";
import { PricingPage } from "./PricingPage";
import { BonaFideMarriageAffidavitPage } from "./BonaFideMarriageAffidavitPage";
import { AffidavitOfRelationshipPage } from "./AffidavitOfRelationshipPage";
import { I751LetterOfSupportPage } from "./I751LetterOfSupportPage";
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

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/new-page/": HardshipPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/pricing/": PricingPage,
  "/bona-fide-marriage-affidavit/": BonaFideMarriageAffidavitPage,
  "/affidavit-of-relationship-for-immigration/": AffidavitOfRelationshipPage,
  "/i-751-letter-of-support/": I751LetterOfSupportPage,
  "/privacy/": PrivacyPage,
  "/refund/": RefundPage,
  "/refund-policy/": RefundPage,
  "/terms/": TermsPage,
};

