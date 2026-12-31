type SectionData = {
  id: string;
  title: string;
  body?: string;
  items?: Array<{ title: string; body: string }>;
  steps?: Array<{ title: string; body: string } | string>;
  table?: {
    caption?: string;
    columns: string[];
    rows: Array<{ cells: string[] }>;
    lastCheckedAt?: string;
  };
};

export function ContentSection({ section }: { section: SectionData }) {
  const paragraphs = (section.body || "").split(/\n\n+/).filter(Boolean);
  return (
    <section id={section.id} className="ss-section content-section" aria-labelledby={`heading-${section.id}`}>
      <div className="page-container">
        <h2 id={`heading-${section.id}`}>{section.title}</h2>
        {paragraphs.length > 0 && (
          <div className="section-body">
            {paragraphs.map((p, i) => <p key={i}>{renderCopy(p)}</p>)}
          </div>
        )}
        {section.steps && section.steps.length > 0 && (
          <ol className="section-steps">
            {section.steps.map((st, i) => (
              <li key={i}>
                {typeof st === "string" ? renderCopy(st) : <><strong>{st.title}</strong>{renderCopy(st.body)}</>}
              </li>
            ))}
          </ol>
        )}
        {section.items && section.items.length > 0 && (
          <div className="section-items">
            {section.items.map((it, i) => (
              <div className="section-item" key={i}>
                <h3>{it.title}</h3>
                <p>{renderCopy(it.body)}</p>
              </div>
            ))}
          </div>
        )}
        {section.table && (
          <div className="ss-scroll">
            <table className="data-table">
              {section.table.caption && <caption>{section.table.caption}</caption>}
              <thead>
                <tr>{section.table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
              </thead>
              <tbody>
                {section.table.rows.map((r, i) => (
                  <tr key={i}>
                    {r.cells.map((cell, j) => j === 0 ? <th scope="row" key={j}>{cell}</th> : <td key={j}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export function FaqSection({ items, toolHref = "#tool" }: { items: Array<{ question: string; answer: string }>; toolHref?: string }) {
  if (!items || items.length === 0) return null;
  return (
    <>
      <section className="ss-section" aria-labelledby="faq-heading">
        <div className="page-container">
          <h2 id="faq-heading">Frequently asked questions</h2>
          <div className="faq-list">
            {items.map((f, i) => (
              <details className="faq-item" key={i} open={i === 0}>
                <summary>{f.question}</summary>
                <p>{renderCopy(f.answer)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section className="ss-section" aria-label="Draft your letter">
        <div className="page-container">
          <p className="section-body">The builder runs in your browser with a free partial preview — no account needed.</p>
          <div className="legal-back">
            <a href={toolHref} className="primary-link">Build my letter preview</a>
          </div>
        </div>
      </section>
    </>
  );
}

export function renderCopy(text: string) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(<a key={k++} href={m[2]}>{m[1]}</a>);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
