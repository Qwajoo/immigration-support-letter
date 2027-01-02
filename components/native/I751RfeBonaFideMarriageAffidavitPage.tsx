import Link from "next/link";
import type { ReactNode } from "react";
import content from "@/content/i-751-rfe-bona-fide-marriage-affidavit.json";
import { buildLetter, I751_RFE_AFFIDAVIT_INPUT } from "@/lib/letter-engine";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteShell } from "@/components/site/SiteShell";
import { LetterBuilderTool } from "./LetterBuilderTool";
import { FaqSection } from "./ContentSections";

type SectionItem = { title: string; body: string };
type SectionData = {
  id: string;
  title: string;
  body?: string;
  items?: SectionItem[];
  steps?: Array<{ title: string; body: string } | string>;
};

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const token = m[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={k++}>{token.slice(2, -2)}</strong>);
    } else {
      const lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (lm) nodes.push(<a key={k++} href={lm[2]}>{lm[1]}</a>);
      else nodes.push(token);
    }
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function RichBody({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  let key = 0;
  const flushBullets = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={key++}>
          {bullets.map((b, i) => <li key={i}>{renderInline(b)}</li>)}
        </ul>
      );
      bullets = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.startsWith("- ")) {
      bullets.push(line.slice(2));
    } else {
      flushBullets();
      if (line.trim()) blocks.push(<p key={key++}>{renderInline(line)}</p>);
    }
  }
  flushBullets();
  return <div className="section-body">{blocks}</div>;
}

function PageSection({ section }: { section: SectionData }) {
  return (
    <section id={section.id} className="ss-section content-section" aria-labelledby={`heading-${section.id}`}>
      <div className="page-container">
        <h2 id={`heading-${section.id}`}>{section.title}</h2>
        {section.body ? <RichBody text={section.body} /> : null}
        {section.steps && section.steps.length > 0 && (
          <ol className="section-steps">
            {section.steps.map((st, i) => (
              <li key={i}>
                {typeof st === "string" ? renderInline(st) : <><strong>{st.title}</strong>{renderInline(st.body)}</>}
              </li>
            ))}
          </ol>
        )}
        {section.items && section.items.length > 0 && (
          <div className="section-items">
            {section.items.map((it, i) => (
              <div className="section-item" key={i}>
                <h3>{it.title}</h3>
                <RichBody text={it.body} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function I751RfeBonaFideMarriageAffidavitPage() {
  // The preset block and interactive engine verification are rendered directly
  // below the tool; skip their duplicate long-form counterparts.
  const sections = (content.sections as SectionData[]).filter(
    (section) => section.id !== "builder" && section.id !== "sample-verification",
  );
  const verified = buildLetter(I751_RFE_AFFIDAVIT_INPUT);
  const verifiedExcerpt = [
    verified.subjectLine,
    verified.referenceLine,
    ...verified.paragraphs.slice(1, 4),
    verified.declarationCaption,
    ...verified.declarationLines,
  ].filter(Boolean).join("\n\n");

  return (
    <SiteShell currentPath="/i-751-rfe-bona-fide-marriage-affidavit/">
      <style>{`
        .rfe-affidavit-page .rfe-hero { padding: 16px 0 8px; }
        .rfe-affidavit-page .rfe-hero h1 { margin: 0 0 8px; font-size: clamp(1.45rem, 4.5vw, 2.25rem); line-height: 1.2; }
        .rfe-affidavit-page .rfe-hero .page-lead { margin: 0; font-size: 0.98rem; line-height: 1.4; }
        .rfe-affidavit-page .rfe-tool-wrap { padding-top: 4px; }
        .rfe-affidavit-page .tool-topbar-disclaimer { margin: 0; font-size: 0.75rem; max-width: 36ch; }
        .rfe-affidavit-page .ss-field-control { max-width: 100%; min-width: 0; box-sizing: border-box; }
        .rfe-affidavit-page pre.rfe-verified-output { white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; max-width: 100%; }
        @media (max-width: 640px) {
          .rfe-affidavit-page .page-container { padding-left: 12px; padding-right: 12px; }
          .rfe-affidavit-page .ss-fields[data-columns="2"],
          .rfe-affidavit-page .secondary-grid { grid-template-columns: minmax(0, 1fr); }
          .rfe-affidavit-page .field-span-2 { grid-column: auto; }
        }
      `}</style>
      <div className="rfe-affidavit-page">
        <section className="ss-section rfe-hero" aria-label={content.h1}>
          <div className="page-container">
            <h1>{content.h1}</h1>
            <p className="page-lead">{renderInline(content.heroText)}</p>
          </div>
        </section>

        <div className="page-container rfe-tool-wrap">
          <LetterBuilderTool strings={uiStringsFor("en")} preset="i-751-rfe-affidavit" />
        </div>

        <section id="verified-example" className="ss-section" aria-labelledby="verified-example-heading">
          <div className="page-container">
            <h2 id="verified-example-heading">Editable Worked Example and Verified Engine Output</h2>
            <p className="section-body">
              The fictional preset loaded above (witness Daniel Reyes writing about Elena Vargas and Michael Chen) produces the deterministic engine output excerpt below. Reproduce it by reloading the filled sample or pressing <strong>Build my letter preview</strong> with unedited values, then edit any answer — for example, change Sacramento to Fresno — and watch that fact update in the live preview. This is sample data for testing the format, never testimony to sign.
            </p>
            <pre className="rfe-verified-output section-body">{verifiedExcerpt}</pre>
            <p className="field-hint">
              Full preview and clean PDF/DOCX files also include the recipient block, printed-name and signature lines, and any optional jurat. Export handoff: use the tool&apos;s export panel to review watermarked structure and continue to one-time clean export on the <Link href="/pricing/">pricing page</Link>; the tool itself does not mail or file anything with USCIS.
            </p>
            <ul>
              <li><strong>Scope limit:</strong> this formatter cannot read your RFE notice, verify an A-Number or receipt number with USCIS, or replace objective documents the officer ordered.</li>
              <li><strong>If validation blocks a build:</strong> fill every highlighted required field, keep specific facts at 40 characters or more, set declaration consent to &quot;yes,&quot; and use a valid email or leave email blank.</li>
              <li><strong>If the jurat appears by mistake:</strong> open &quot;More options&quot; and untick the optional notary block; the § 1746 unsworn declaration remains in place.</li>
            </ul>
            <p><a href="#tool" className="primary-link">Return to the editable builder</a></p>
          </div>
        </section>

        {sections.map((section) => (
          <PageSection key={section.id} section={section} />
        ))}

        <section className="ss-section" aria-labelledby="related-pages-heading">
          <div className="page-container">
            <h2 id="related-pages-heading">Related Pages and Export Handoff</h2>
            <p className="section-body">
              After the witness reviews and signs the exported document, hand it back to the couple or their attorney for assembly under the instructions in the notice. Compare the friendlier <Link href="/i-751-letter-of-support/">I-751 letter of support</Link>, the standard <Link href="/bona-fide-marriage-affidavit/">bona fide marriage affidavit</Link>, or the broader <Link href="/affidavit-of-relationship-for-immigration/">affidavit of relationship for immigration</Link>, or return to the <Link href="/">main letter builder</Link>.
            </p>
            <p className="field-hint">Published by Immigration Support Letter · Published January 2, 2027 · Last updated January 2, 2027</p>
          </div>
        </section>

        <FaqSection items={content.faq} />
      </div>
    </SiteShell>
  );
}
