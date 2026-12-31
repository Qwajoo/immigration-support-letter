import { renderCopy } from "./ContentSections";
import Link from "next/link";
import content from "@/content/home.json";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteShell } from "@/components/site/SiteShell";
import { LetterBuilderTool } from "./LetterBuilderTool";
import { ContentSection, FaqSection } from "./ContentSections";
import { FamilyGrowthSections } from "./FamilyGrowthSections";

export function HomePage() {
  return (
    <SiteShell currentPath="/">
      <div className="tool-hero">
        <h1 className="tool-h1">{content.h1}</h1>
        <p className="hero-tool-hint">Free fictional family sample below — edit any field and generate your preview right here.</p>
        <LetterBuilderTool strings={uiStringsFor("en")} />
      </div>
      <div className="hero-support">
        <p>{renderCopy(content.heroText)}</p>
        <div className="hero-ctas">
          <a href="#tool" className="primary-link">Start my letter preview</a>
          <Link href="/pricing/" className="secondary-link">See one-time export prices</Link>
        </div>
        <p className="last-updated-note">Last updated: <time dateTime="2026-12-29">December 29, 2026</time></p>
      </div>
      {content.sections.map((section) => (
        <ContentSection key={section.id} section={section} />
      ))}
      <div className="page-container">
        <p><Link href="/new-page/">Explain a family caregiving gap with the editable extreme hardship letter sample.</Link></p>
        <p><Link href="/bona-fide-marriage-affidavit/">Writing a third-party affidavit from a friend or family witness? Open the <strong>Bona Fide Marriage Affidavit</strong> builder preset.</Link></p>
      </div>
      <FamilyGrowthSections />
      <FaqSection items={content.faq} />
    </SiteShell>
  );
}
