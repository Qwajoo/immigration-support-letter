import content from "@/content/contact.json";
import { SiteShell } from "@/components/site/SiteShell";
import { ContentSection, renderCopy } from "./ContentSections";
import { ContactForm } from "./ContactForm";

const CONTACT_EMAIL = "hello@immigrationsupportletter.com";

export function ContactPage() {
  return (
    <SiteShell currentPath="/contact/">
      <div className="page-container">
        <div className="page-head">
          <h1 className="page-h1">{content.h1}</h1>
          <p className="page-lead">{renderCopy(content.heroText)}</p>
        </div>
        <div className="contact-grid">
          <div className="contact-aside">
            <h2 style={{ fontSize: 21 }}>Email us directly</h2>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <p>Send us a question about the letter builder, an export file, or a one-time order through Waffo.</p>
            <p><strong>What to include:</strong> the letter scenario (family, extreme hardship, relationship or employment), the device and browser you used, and a screenshot or description of the message you saw.</p>
            <p><strong>Please leave out:</strong> A-Numbers, passport numbers, full birth dates and copies of immigration filings. Do not send legal documents for review — we are a drafting utility, not a law firm.</p>
            <p>Looking for the builder instead? <a href="/#tool">Open the letter builder</a>.</p>
          </div>
          <ContactForm />
        </div>
      </div>
      {content.sections.map((section) => (
        <ContentSection key={section.id} section={section} />
      ))}
    </SiteShell>
  );
}
