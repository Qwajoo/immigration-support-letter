import Link from "next/link";
import type { ReactNode } from "react";
import content from "@/content/i-751-letter-of-support.json";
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

function PageSection({ section, withTool }: { section: SectionData; withTool?: boolean }) {
  return (
    <section id={section.id} className="ss-section content-section" aria-labelledby={`heading-${section.id}`}>
      <div className="page-container">
        {withTool ? (
          <LetterBuilderTool strings={uiStringsFor("en")} preset="i-751-support" />
        ) : null}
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

export function I751LetterOfSupportPage() {
  const sections = content.sections as SectionData[];
  const homeNav = siteConfig.routes.find((r) => r.path === "/")?.navLabel || "Letter Builder";
  const pricingNav = siteConfig.routes.find((r) => r.path === "/pricing/")?.navLabel || "Pricing";
  const bonaFideNav = siteConfig.routes.find((r) => r.path === "/bona-fide-marriage-affidavit/")?.navLabel || "Marriage affidavit";
  return (
    <SiteShell currentPath="/i-751-letter-of-support/">
      <section className="ss-section" aria-label={content.h1}>
        <div className="page-container">
          <h1>{content.h1}</h1>
          <p className="page-lead">{renderInline(content.heroText)}</p>
          <nav className="template-switch" aria-label="Letter templates">
            <span>Template:</span>
            <a href="/i-751-letter-of-support/" aria-current="page">I-751 support letter</a>
            <a href="/bona-fide-marriage-affidavit/">Bona fide marriage affidavit</a>
            <a href="/#tool">General support letter</a>
          </nav>
          {content.ctas.length > 0 && (
            <div className="hero-ctas">
              {content.ctas.map((cta: { label: string; href: string }, i: number) => (
                <a key={cta.href} href={cta.href} className={i === 0 ? "primary-link" : "secondary-link"}>
                  {cta.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
      {sections.map((section) => (
        <PageSection key={section.id} section={section} withTool={section.id === "builder"} />
      ))}
      <section className="ss-section" aria-labelledby="related-pages-heading">
        <div className="page-container">
          <h2 id="related-pages-heading">Related pages</h2>
          <p className="section-body">
            Need the formal third-party marriage affidavit structure instead? Read our{" "}
            <Link href="/bona-fide-marriage-affidavit/">bona fide marriage affidavit</Link> guide and builder.
          </p>
          <p className="section-body">
            When a third-party witness who knows your relationship firsthand needs a sworn declaration under penalty of perjury rather than a personal I-751 friend letter, use our{" "}
            <Link href="/bona-fide-marriage-affidavit/">formal bona fide marriage affidavit structure and builder</Link>{" "}
            to organize specific shared-life examples and sign with the proper statutory wording.
          </p>
          <ul>
            <li><Link href="/bona-fide-marriage-affidavit/">{bonaFideNav}</Link></li>
            <li><Link href="/">{homeNav}</Link></li>
            <li><Link href="/pricing/">{pricingNav}</Link></li>
          </ul>
        </div>
      </section>
      <FaqSection items={content.faq} />
    </SiteShell>
  );
}
