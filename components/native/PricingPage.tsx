import Link from "next/link";
import { renderCopy } from "./ContentSections";
import content from "@/content/pricing.json";
import { SiteShell } from "@/components/site/SiteShell";
import { ContentSection, FaqSection } from "./ContentSections";
import { CheckoutNotice } from "./CheckoutNotice";

export function PricingPage() {
  return (
    <SiteShell currentPath="/pricing/">
      <div className="page-container">
        <div className="page-head">
          <h1 className="page-h1">{content.h1}</h1>
          <p className="page-lead">{renderCopy(content.heroText)}</p>
          <p className="last-updated-note">Last updated: <time dateTime="2026-12-29">December 29, 2026</time></p>
        </div>
        <section aria-labelledby="plans-heading" className="ss-section" style={{ paddingTop: 18 }}>
          <h2 id="plans-heading">One-time export options</h2>
          <div className="plan-grid">
            <div className="plan-card">
              <p className="plan-name">Free Preview</p>
              <p className="plan-price">$0</p>
              <p className="plan-period">Free forever · no account needed</p>
              <ul>
                <li>Full guided fields and 28 U.S.C. § 1746 declaration</li>
                <li>Live partial preview (opening and structure visible, lower half blurred)</li>
                <li>Free partial preview (no free download)</li>
              </ul>
              <a href="/#tool" className="secondary-link">Open the free builder</a>
            </div>
            <div className="plan-card featured" data-shipsite-paywall="" data-shipsite-moment="page" data-shipsite-offer="single-letter">
              <p className="plan-name">Single Letter</p>
              <p className="plan-price">$9.90</p>
              <p className="plan-period">One-time payment · not a subscription</p>
              <ul>
                <li>1 clean, watermark-free PDF + editable DOCX</li>
                <li>1 unlocked letter credit on your device</li>
                <li>Keep editing your draft locally</li>
              </ul>
              <a href="/api/pay/checkout?plan=single" data-shipsite-checkout data-product="single" data-shipsite-cta className="plan-cta">Buy the single letter — $9.90</a>
            </div>
            <div className="plan-card" data-shipsite-paywall="" data-shipsite-moment="page" data-shipsite-offer="five-letter-pack">
              <p className="plan-name">5-Letter Pack</p>
              <p className="plan-price">$19.90</p>
              <p className="plan-period">5 export credits · never expire</p>
              <ul>
                <li>Unlocks 5 letters for clean download</li>
                <li>Best for family and witness letter sets</li>
                <li>Same live preview before any purchase</li>
              </ul>
              <a href="/api/pay/checkout?plan=family-5" data-shipsite-checkout data-product="family-5" data-shipsite-cta className="plan-cta">Buy the 5-letter pack — $19.90</a>
            </div>
          </div>
          <CheckoutNotice />
          <p className="review-note">
            Paid export is sold through Waffo (pancake.waffo.ai) as a one-time purchase, never a subscription. If online payment is temporarily unavailable when you try to check out, nothing is charged and you can keep using the free builder. No free trial of clean exports is offered because the free tier is a partial preview only and includes no download.
          </p>
        </section>
      </div>
      {content.sections.map((section) => (
        <ContentSection key={section.id} section={section} />
      ))}
      <div className="page-container">
        <p>Need a third-party marriage witness statement? Try the <Link href="/bona-fide-marriage-affidavit/">Bona Fide Marriage Affidavit</Link> preset.</p>
      </div>
      <FaqSection items={content.faq} toolHref="/#tool" />
    </SiteShell>
  );
}
