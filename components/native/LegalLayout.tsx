import { renderCopy } from "./ContentSections";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";

type Section = { id: string; title: string; body?: string; items?: Array<{ title: string; body: string }> };

export function LegalPageLayout({
  route,
  title,
  lead,
  sections,
}: {
  route: string;
  title: string;
  lead: string;
  sections: Section[];
}) {
  return (
    <SiteShell currentPath={route}>
      <div className="page-container">
        <div className="page-head">
          <h1 className="page-h1">{title}</h1>
          <p className="page-lead">{renderCopy(lead)}</p>
        </div>
        <div className="legal-layout">
          <nav className="legal-toc" aria-label="On this page">
            <strong>On this page</strong>
            <ul>
              {sections.map((s) => (
                <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
              ))}
            </ul>
          </nav>
          <div className="legal-sections">
            {sections.map((s) => (
              <section id={s.id} key={s.id} aria-labelledby={`h-${s.id}`}>
                <h2 id={`h-${s.id}`}>{s.title}</h2>
                {(s.body || "").split(/\n\n+/).filter(Boolean).map((p, i) => <p key={i}>{renderCopy(p)}</p>)}
                {s.items && s.items.length > 0 && (
                  <ul>
                    {s.items.map((it, i) => <li key={i} style={{ marginBottom: 8 }}><strong>{it.title}:</strong> {renderCopy(it.body)}</li>)}
                  </ul>
                )}
              </section>
            ))}
            <div className="legal-back">
              <Link href="/#tool" className="primary-link">Build my letter preview</Link>
            </div>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
