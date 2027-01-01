import Link from "next/link";
import type { ReactNode } from "react";
import content from "@/content/affidavit-of-relationship-for-immigration.json";
import { siteConfig } from "@/lib/site-config";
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
  const re = /(\*\*[^*]+?\*\*|\[[^\]]+?\]\([^)]+?\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const token = m[0];
    if (token.startsWith("**")) {
      nodes.push(<strong key={k++}>{token.slice(2, -2)}</strong>);
    } else {
      const lm = /^\[([^\]]+?)\]\(([^)]+?)\)$/.exec(token);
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

function PageSection({ section, withTool }: { section: SectionData; withTool?: boolean }) {
  const paragraphs = (section.body || "").split(/\n\n+/).filter(Boolean);
  return (
    <section id={section.id} className="ss-section content-section" aria-labelledby={`heading-${section.id}`}>
      <div className="page-container">
        {withTool ? (
          <LetterBuilderTool strings={uiStringsFor("en")} preset="relationship-affidavit" />
        ) : null}
        <h2 id={`heading-${section.id}`}>{section.title}</h2>
        {paragraphs.length > 0 && (
          <div className="section-body">
            {paragraphs.map((p, i) => (
              <RichBody key={i} text={p} />
            ))}
          </div>
        )}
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

export function AffidavitOfRelationshipPage() {
  const sections = content.sections as SectionData[];
  const homeNav = siteConfig.routes.find((r) => r.path === "/")?.navLabel || "Letter Builder";
  const pricingNav = siteConfig.routes.find((r) => r.path === "/pricing/")?.navLabel || "Pricing";
  const bonaFideNav = siteConfig.routes.find((r) => r.path === "/bona-fide-marriage-affidavit/")?.navLabel || "Bona fide marriage affidavit";
  const i751Nav = siteConfig.routes.find((r) => r.path === "/i-751-letter-of-support/")?.navLabel || "I-751 letter of support";
  return (
    <SiteShell currentPath="/affidavit-of-relationship-for-immigration/">
      <section className="ss-section" aria-label={content.h1}>
        <div className="page-container">
          <h1>{content.h1}</h1>
          <p className="page-lead">{renderInline(content.heroText)}</p>
          <div className="hero-ctas">
            {content.ctas.map((cta: { label: string; href: string }, i: number) => (
              <a key={cta.href} href={cta.href} className={i === 0 ? "primary-link" : "secondary-link"}>
                {cta.label}
              </a>
            ))}
          </div>
        </div>
      </section>
      {sections.map((section) => (
        <PageSection key={section.id} section={section} withTool={section.id === "builder"} />
      ))}
      <section className="ss-section" aria-labelledby="related-pages-heading">
        <div className="page-container">
          <h2 id="related-pages-heading">Related pages</h2>
          <p>
            If your letter's whole job is proving a marriage is genuine for a conditional resident's filing, use
            the dedicated <Link href="/bona-fide-marriage-affidavit/">{bonaFideNav} builder</Link> instead; for the
            petitioner's own transmittal letter, see the <Link href="/i-751-letter-of-support/">{i751Nav} page</Link>.
          </p>
          <ul>
            <li><Link href="/bona-fide-marriage-affidavit/">{bonaFideNav}</Link></li>
            <li><Link href="/i-751-letter-of-support/">{i751Nav}</Link></li>
            <li><Link href="/">{homeNav}</Link></li>
            <li><Link href="/pricing/">{pricingNav}</Link></li>
          </ul>
        </div>
      </section>
      <FaqSection items={content.faq} />
    </SiteShell>
  );
}
