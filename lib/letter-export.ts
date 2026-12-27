import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { zipSync, strToU8 } from "fflate";
import { DISCLAIMER, DRAFT_MARK, type FormattedLetter } from "./letter-engine";

export async function buildLetterPdf(
  letter: FormattedLetter,
  options: { watermarked: boolean; applicantName: string },
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${options.applicantName} - Immigration Support Letter${options.watermarked ? " (Draft Preview)" : ""}`);
  pdf.setCreator("Immigration Support Letter Builder");
  pdf.setSubject("Immigration support letter drafted from visitor's own facts");

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);

  const W = 612;
  const H = 792;
  const marginX = 72;
  const topY = H - 68;
  const bottomY = 76;
  const fontSize = 11;
  const lineHeight = 15.5;
  const maxWidth = W - marginX * 2;

  interface Line {
  kind: "line";
  text: string; font: typeof serif; size: number; spaceAfter: number }
  const blocks: Array<{ kind: "gap"; pt: number } | Line> = [];
  const wrap = (text: string, font: typeof serif, size: number): string[] => {
    const out: string[] = [];
    for (const rawLine of text.split("\n")) {
      const words = rawLine.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(""); continue; }
      let line = words[0];
      for (let i = 1; i < words.length; i++) {
        const candidate = `${line} ${words[i]}`;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) line = candidate;
        else { out.push(line); line = words[i]; }
      }
      out.push(line);
    }
    return out;
  };
  const addPara = (text: string, font: typeof serif = serif, size = fontSize, spaceAfter = 9) => {
    for (const l of wrap(text, font, size)) blocks.push({ kind: "line", text: l, font, size, spaceAfter: 0 } as Line & { kind: "line" });
    blocks.push({ kind: "gap", pt: spaceAfter });
  };

  addPara(letter.dateLine, serif, fontSize, 12);
  for (const l of letter.recipientLines) addPara(l, serif, fontSize, 0);
  blocks.push({ kind: "gap", pt: 10 });
  addPara(letter.subjectLine, bold, fontSize, 2);
  if (letter.referenceLine) addPara(letter.referenceLine, serif, fontSize, 10);
  else blocks.push({ kind: "gap", pt: 6 });
  addPara(letter.salutation, serif, fontSize, 9);
  for (const p of letter.paragraphs) addPara(p, serif, fontSize, 10);
  addPara(letter.declarationCaption, bold, 10, 5);
  for (const dl of letter.declarationLines) addPara(dl, serif, fontSize, 6);
  blocks.push({ kind: "gap", pt: 6 });
  addPara(letter.closingLine, serif, fontSize, 20);
  letter.signatureLines.forEach((s, idx) => addPara(s, idx === 1 ? bold : serif, fontSize, idx === 0 ? 4 : 2));
  if (letter.notaryLines.length) {
    blocks.push({ kind: "gap", pt: 10 });
    letter.notaryLines.forEach((n, i) => addPara(n, i === 0 ? bold : serif, 10, 4));
  }

  const pages: Array<typeof blocks> = [];
  let current: typeof blocks = [];
  let y = topY;
  for (const item of blocks) {
    const h = item.kind === "gap" ? item.pt : lineHeight;
    if (y - h < bottomY) { pages.push(current); current = []; y = topY; }
    current.push(item);
    y -= h;
  }
  pages.push(current);

  pages.forEach((pg, idx) => {
    const page = pdf.addPage([W, H]);
    if (options.watermarked) {
      for (let k = 0; k < 3; k++) {
        page.drawText(DRAFT_MARK, {
          x: 95 + k * 10,
          y: 240 + k * 130,
          size: 44,
          font: sans,
          color: rgb(0.88, 0.93, 0.94),
          rotate: degrees(35),
        });
      }
      page.drawText(`${DRAFT_MARK} — NOT FOR FILING`, {
        x: marginX, y: H - 42, size: 9, font: sans, color: rgb(0.06, 0.42, 0.41),
      });
    }
    let cy = topY;
    for (const item of pg) {
      if (item.kind === "gap") { cy -= item.pt; continue; }
      page.drawText(item.text, { x: marginX, y: cy - item.size, size: item.size, font: item.font, color: rgb(0.11, 0.16, 0.2) });
      cy -= lineHeight;
    }
    page.drawLine({ start: { x: marginX, y: 62 }, end: { x: W - marginX, y: 62 }, thickness: 0.5, color: rgb(0.75, 0.8, 0.84) });
    page.drawText(DISCLAIMER, { x: marginX, y: 49, size: 6.8, font: sans, color: rgb(0.28, 0.33, 0.38) });
    page.drawText(`Page ${idx + 1} of ${pages.length}`, { x: W - marginX - 52, y: 35, size: 7.5, font: sans, color: rgb(0.28, 0.33, 0.38) });
  });

  return pdf.save();
}

function xmlEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function docxPara(text: string, bold = false, sizeHalfPt = 22): string {
  const runs = text.split(/\n+/).map((part, i) => {
    const br = i > 0 ? "<w:br/>" : "";
    return `${br}<w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="${sizeHalfPt}"/></w:rPr><w:t xml:space="preserve">${xmlEscape(part)}</w:t></w:r>`;
  }).join("");
  return `<w:p><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr>${runs}</w:p>`;
}

export function buildLetterDocx(
  letter: FormattedLetter,
  options: { watermarked: boolean },
): Uint8Array {
  const body: string[] = [];
  if (options.watermarked) body.push(docxPara(`${DRAFT_MARK} — NOT FOR FILING`, true, 24));
  body.push(docxPara(letter.dateLine));
  body.push(docxPara(letter.recipientLines.join("\n")));
  body.push(docxPara(letter.subjectLine, true));
  if (letter.referenceLine) body.push(docxPara(letter.referenceLine, true));
  body.push(docxPara(letter.salutation));
  for (const p of letter.paragraphs) body.push(docxPara(p));
  body.push(docxPara(letter.declarationCaption, true));
  for (const d of letter.declarationLines) body.push(docxPara(d));
  body.push(docxPara(letter.closingLine));
  body.push(docxPara(letter.signatureLines.join("\n")));
  if (letter.notaryLines.length) for (const n of letter.notaryLines) body.push(docxPara(n, n.startsWith("NOTARY")));
  body.push(docxPara(DISCLAIMER, false, 18));

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

  return zipSync({
    "[Content_Types].xml": strToU8(contentTypes),
    "_rels/.rels": strToU8(rels),
    "word/document.xml": strToU8(documentXml),
  }, { level: 6 });
}
