// Visual recipe tokens for Immigration Support Letter: cool drafting-room blue-grey ground,
// navy primary action, deep teal accents, paper-white letter sheet.
export const recipeStyles = `
:root {
  --ground: #eef3f6;
  --surface: #ffffff;
  --surface-alt: #e2ebf2;
  --text: #152a3c;
  --text-muted: #44586a;
  --accent: #16324f;
  --accent-hover: #0e2238;
  --accent-soft: #d9e6f2;
  --accent-ink: #16324f;
  --highlight: #0f6b67;
  --highlight-soft: #d8ecea;
  --line: #b7c6d3;
  --line-strong: #7f95a8;
  --danger: #a61d24;
  --radius: 10px;
  --radius-inner: 6px;
}
body { background: var(--ground); color: var(--text); }
.ss-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ss-field-label { font-weight: 600; font-size: 14px; color: var(--text); }
.ss-field-control { min-height: 44px; border: 1px solid var(--line-strong); border-radius: var(--radius-inner); background: var(--surface); color: var(--text); padding: 9px 12px; font-size: 15px; }
.ss-primary, .primary { background: var(--accent); color: #fff; border-radius: 8px; min-height: 46px; font-weight: 600; }
`;
