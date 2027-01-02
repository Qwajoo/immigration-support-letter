"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  BLANK_INPUT,
  FAMILY_SAMPLE_EVENT,
  FAMILY_SAMPLE_INPUT,
  I751_SUPPORT_SAMPLE_INPUT,
  I751_RFE_AFFIDAVIT_INPUT,
  DISCLAIMER,
  DRAFT_MARK,
  INPUT_ID_TO_KEY,
  LetterInput,
  SAMPLE_INPUT,
  SCENARIOS,
  buildLetter,
  validateLetterInput,
} from "@/lib/letter-engine";
import { buildLetterDocx, buildLetterPdf } from "@/lib/letter-export";
import type { UiStrings } from "@/lib/ui-strings";

type TextKey = keyof LetterInput;

const STORAGE_KEY = "isl_letter_draft_v1";

const MARRIAGE_AFFIDAVIT_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  scenario: "Bona fide relationship",
  recipient: "U.S. Citizenship and Immigration Services",
  relationship: "Close family friend of both spouses",
  specificFacts:
    "In June 2022, I helped Maria Elena Lopez and her husband move into their apartment on Alder Street and stayed for a week to care for their daughter Sofia after her surgery. I have shared holidays and family meals with the couple every month since 2021.",
};

const RELATIONSHIP_AFFIDAVIT_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  scenario: "Bona fide relationship",
  recipient: "U.S. Citizenship and Immigration Services",
  relationship: "Godmother of the petitioner",
  specificFacts:
    "I first met Elena Vasquez and her husband Daniel Okafor on June 15, 2019, at the baptism of my son at St. Patrick Catholic Church in San Antonio, Texas. Since then I have joined the family for Sunday dinner at their Lansing, Michigan apartment about every two weeks, and I attended their vow renewal ceremony at their home in July 2023.",
};

const HARDSHIP_SAMPLE: LetterInput = {
  ...SAMPLE_INPUT,
  scenario: "Extreme hardship",
  applicantANumber: "",
  writerStatus: "",
  letterDate: "April 15, 2025",
  relationship: "brother-in-law",
  specificFacts: [
    "My sister Ana is Maria’s wife. Since March 2025 I have met them at the clinic on Tuesday mornings before my shift. I see Maria help Ana out of the car and walk with her to reception.",
    "On April 8, 2025, Maria was ill. I took Ana to her appointment and clocked in late. My supervisor let me make up the time that evening but declined my request to start late every Tuesday.",
    "If Maria leaves and Ana stays here, I can cover occasional visits, but not the weekly trip. The first bus from Ana’s street reaches the clinic after check-in closes, according to the timetable I checked with her. I worry she would miss treatment until she could arrange another ride."
  ].join("\n"),
};

export { I751_RFE_AFFIDAVIT_INPUT };

export function LetterBuilderTool({
  strings,
  preset,
}: {
  strings: UiStrings;
  preset?: "marriage-affidavit" | "i-751-support" | "hardship" | "relationship-affidavit" | "i-751-rfe-affidavit";
}) {
  const defaultInput =
    preset === "marriage-affidavit"
      ? MARRIAGE_AFFIDAVIT_INPUT
      : preset === "i-751-support"
        ? I751_SUPPORT_SAMPLE_INPUT
        : preset === "relationship-affidavit"
          ? RELATIONSHIP_AFFIDAVIT_INPUT
          : preset === "hardship" ? HARDSHIP_SAMPLE : preset === "i-751-rfe-affidavit" ? I751_RFE_AFFIDAVIT_INPUT : SAMPLE_INPUT;
  const storageKey =
    preset === "marriage-affidavit"
      ? "isl_marriage_affidavit_draft_v1"
      : preset === "i-751-support"
        ? "isl_i751_support_draft_v1"
        : preset === "relationship-affidavit"
          ? "isl_relationship_affidavit_draft_v1"
          : preset === "hardship" ? "isl_hardship_draft_v1" : preset === "i-751-rfe-affidavit" ? "isl_i751_rfe_affidavit_draft_v1" : STORAGE_KEY;
  const [input, setInput] = useState<LetterInput>(() => ({ ...defaultInput }));
  const [state, setState] = useState<"idle" | "working" | "result" | "error">("idle");
  const [buildCount, setBuildCount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSample, setIsSample] = useState(true);
  const [unlocked] = useState(false);
  const [exportStatus, setExportStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [exportKind, setExportKind] = useState<"pdf" | "docx">("pdf");
  const [history, setHistory] = useState<Array<{ input: LetterInput; isSample: boolean }>>([]);
  const [draftWarning, setDraftWarning] = useState("");
  const [sampleNotice, setSampleNotice] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      // Local storage unavailable: draft stays in memory.
    }
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || typeof parsed.writerName !== "string" ||
          (Object.keys(defaultInput) as TextKey[]).some((key) =>
            Object.hasOwn(parsed, key) && typeof parsed[key] !== typeof defaultInput[key])) {
          throw new Error("Invalid saved letter");
        }
        setInput({ ...defaultInput, ...parsed });
        setIsSample(false);
      } catch {
        setDraftWarning("The saved draft is damaged or in an unsupported format. We couldn't open it. The fictional sample is shown instead. Enter your details to start a new draft.");
      }
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [storageKey, defaultInput]);

  // The page's sample shortcut must remember the current draft, not the initial sample.
  const loadFamilySample = useEffectEvent(() => showSample(FAMILY_SAMPLE_INPUT));
  useEffect(() => {
    const onLoadFamilySample = () => loadFamilySample();
    window.addEventListener(FAMILY_SAMPLE_EVENT, onLoadFamilySample);
    return () => window.removeEventListener(FAMILY_SAMPLE_EVENT, onLoadFamilySample);
  }, [storageKey]);

  const s = strings as unknown as Record<string, unknown>;
  const L = (key: string, fallback: string) => (typeof s[key] === "string" && s[key] ? (s[key] as string) : fallback);
  const fieldErrors = (s.fieldErrors ?? {}) as Record<string, string>;
  const letter = useMemo(() => buildLetter(input), [input]);

  function remember(next: LetterInput) {
    if ((Object.keys(next) as TextKey[]).every((key) => next[key] === input[key])) return;
    setHistory((previous) => [...previous.slice(-59), { input, isSample }]);
  }

  function persist(next: LetterInput) {
    setDraftWarning("");
    setSampleNotice("");
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors.
    }
  }

  function updateField(key: TextKey, value: string) {
    const next = { ...input, [key]: value };
    remember(next);
    setInput(next);
    setIsSample(false);
    persist(next);
    const id = (Object.keys(INPUT_ID_TO_KEY) as string[]).find((k) => INPUT_ID_TO_KEY[k] === key);
    if (id && errors[id]) {
      const nextErrors = { ...errors };
      delete nextErrors[id];
      setErrors(nextErrors);
      setState("result");
    }
  }

  function toggleNotary(checked: boolean) {
    const next = { ...input, notary: checked };
    remember(next);
    setInput(next);
    setIsSample(false);
    persist(next);
  }

  function showSample(sample: LetterInput) {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const next = { ...sample };
    remember(next);
    setInput(next);
    setIsSample(true);
    setErrors({});
    setState("result");
    setBuildCount((count) => count + 1);
    setExportStatus("idle");
    setExportKind("pdf");
    persist(next);
    setSampleNotice("Filled sample loaded. Edit any field to personalize it.");
    paperRef.current?.querySelector("article")?.scrollTo({ top: 0 });
  }

  function loadSample() {
    showSample(defaultInput);
  }

  function onUndo() {
    const prev = history.at(-1);
    if (!prev) return;
    setHistory((previous) => previous.slice(0, -1));
    setInput(prev.input);
    setIsSample(prev.isSample);
    persist(prev.input);
    setErrors({});
    setExportStatus("idle");
    setState("result");
  }

  function onReset() {
    const next: LetterInput = { ...BLANK_INPUT };
    remember(next);
    setInput(next);
    setIsSample(false);
    setErrors({});
    setState("result");
    setExportStatus("idle");
    persist(next);
  }

  function onBuild(e?: React.FormEvent) {
    if (e) e.preventDefault();
    // The live formatter accepts incomplete text. Review tips must not gate a preview.
    setErrors({});
    setSampleNotice("");
    setState("working");
    setExportStatus("idle");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setBuildCount((n) => n + 1);
      setState("result");
      paperRef.current?.querySelector("article")?.scrollTo({ top: 0 });
      if (window.innerWidth < 900) {
        paperRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    }, 120);
  }

  function triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function downloadExport(kind: "pdf" | "docx", clean: boolean) {
    if (exportStatus === "working") return;
    const found = validateLetterInput(input, fieldErrors);
    // A short but readable account is a writing suggestion, not an export limit.
    if (input.specificFacts.trim()) delete found["specific-facts"];
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setState("error");
      return;
    }
    setErrors({});
    setExportStatus("working");
    setExportKind(kind);
    try {
      const safeName =
        (input.applicantName.trim() || "immigration-letter")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "immigration-letter";
      if (kind === "pdf") {
        const bytes = await buildLetterPdf(letter, { watermarked: !clean, applicantName: input.applicantName });
        const copy = new Uint8Array(bytes.length);
        copy.set(bytes);
        triggerDownload(new Blob([copy.buffer], { type: "application/pdf" }), `${safeName}${clean ? "" : "-watermarked"}.pdf`);
      } else {
        const bytes = buildLetterDocx(letter, { watermarked: !clean });
        const copy = new Uint8Array(bytes.length);
        copy.set(bytes);
        triggerDownload(
          new Blob([copy.buffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }),
          `${safeName}${clean ? "" : "-watermarked"}.docx`,
        );
      }
      setExportStatus("done");
    } catch {
      setExportStatus("error");
    }
  }

  const selectField = (
    id: string,
    label: string,
    key: TextKey,
    options: Array<{ value: string; label: string }>,
  ) => {
    const fieldKey = INPUT_ID_TO_KEY[id];
    return (
      <div className="ss-field" key={id}>
        <label className="ss-field-label" htmlFor={`field-${id}`}>{label}</label>
        <select
          id={`field-${id}`}
          className="ss-field-control"
          name={id}
          data-tool-input={id}
          value={String(input[fieldKey] ?? "")}
          aria-invalid={Boolean(errors[id]) || undefined}
          aria-describedby={errors[id] ? `err-${id}` : undefined}
          onChange={(e) => updateField(fieldKey, e.target.value)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} selected={o.value === SAMPLE_INPUT[fieldKey] ? true : undefined} style={{ display: "none" }} hidden={o.value !== SAMPLE_INPUT[fieldKey] ? true : undefined}>{o.label}</option>
          ))}
        </select>
        {errors[id] && <p className="field-error" id={`err-${id}`} data-field-error={id}>{errors[id]}</p>}
      </div>
    );
  };

  // Clean select without hidden option hacks (keeps defaultSelected on the sample value).
  const cleanSelect = (
    id: string,
    label: string,
    key: TextKey,
    options: Array<{ value: string; label: string }>,
  ) => {
    const fieldKey = INPUT_ID_TO_KEY[id];
    return (
      <div className="ss-field" key={id}>
        <label className="ss-field-label" htmlFor={`field-${id}`}>{label}</label>
        <select
          id={`field-${id}`}
          className="ss-field-control"
          name={id}
          data-tool-input={id}
          value={String(input[fieldKey] ?? "")}
          aria-invalid={Boolean(errors[id]) || undefined}
          aria-describedby={errors[id] ? `err-${id}` : undefined}
          onChange={(e) => updateField(fieldKey, e.target.value)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {errors[id] && <p className="field-error" id={`err-${id}`} data-field-error={id}>{errors[id]}</p>}
      </div>
    );
  };
  void selectField;

  const textField = (id: string, label: string, key: TextKey, placeholder = "") => {
    const fieldKey = INPUT_ID_TO_KEY[id] ?? key;
    return (
      <div className="ss-field" key={id}>
        <label className="ss-field-label" htmlFor={`field-${id}`}>{label}</label>
        <input
          id={`field-${id}`}
          className="ss-field-control"
          type="text"
          name={id}
          data-tool-input={id}
          value={String(input[fieldKey])}
          placeholder={placeholder}
          aria-invalid={Boolean(errors[id]) || undefined}
          aria-describedby={errors[id] ? `err-${id}` : undefined}
          onChange={(e) => updateField(fieldKey, e.target.value)}
        />
        {errors[id] && <p className="field-error" id={`err-${id}`} data-field-error={id}>{errors[id]}</p>}
      </div>
    );
  };

  const { "specific-facts": briefFacts, "writer-email": emailIssue, consent: unconfirmed, ...missing } = validateLetterInput(input, fieldErrors);
  const previewTips: string[] = [];
  if (briefFacts) {
    previewTips.push("A brief account may lack context. We format only the facts you enter. Try 40 or more characters describing when and where you saw something happen.");
  }
  if (Object.keys(missing).length) {
    previewTips.push(`We can still format your draft, but it may have gaps or use the default recipient. ${Object.values(missing).join(" ")}`);
  }
  if (emailIssue) {
    previewTips.push("We keep the email as entered, so replies may not reach you. Check the address under More options or leave it blank.");
  }
  if (unconfirmed) {
    previewTips.push("The declaration is shown as draft wording only. Review the facts before confirming your personal knowledge under More options.");
  }
  if (letter.pageCount > 2) {
    previewTips.push("This draft may exceed two pages. We keep your text and estimate page breaks from line length. Consider one or two focused pages unless your instructions say otherwise.");
  } else if (/\S{89,}/u.test(letter.plainText) || /[\u3000-\u9fff\uac00-\ud7af]/u.test(letter.plainText)) {
    previewTips.push("Page breaks may differ from the estimate because some text wraps differently. We keep your text and estimate pages from line length. Try shorter paragraphs and break up long strings where appropriate.");
  }

  const settings = <>
            {cleanSelect("scenario", L("scenarioLabel", "Letter scenario"), "scenario", SCENARIOS.map((v) => ({ value: v, label: v })))}
            {cleanSelect("destination", L("destinationLabel", "Destination country"), "destination", [
              { value: "United States", label: "United States" },
              { value: "United Kingdom", label: "United Kingdom" },
              { value: "Canada", label: "Canada" },
            ])}
            {cleanSelect("signing-location", L("signingLocationLabel", "Where will you sign?"), "signingLocation", [
              { value: "Inside the United States", label: "Inside the United States" },
              { value: "Outside the United States", label: "Outside the United States" },
            ])}
            {textField("letter-date", L("letterDateLabel", "Letter date"), "letterDate", "December 27, 2026")}
  </>;

  return (
    <section
      id="tool"
      className="ss-tool letter-builder"
      data-capability="immigration-letter-builder"
      data-operation="immigration-letter-builder"
      data-state={state}
      data-tool-surface="true"
      aria-label="Immigration Support Letter Builder"
    >
      <div className="tool-topbar">
        <div className="tool-topbar-title">
          {preset === "hardship" ? <h2 className="ss-field-label">Load the Extreme Hardship Sample</h2> : preset === "i-751-rfe-affidavit" ? <strong>I-751 RFE affidavit preset (Bona fide relationship)</strong> : <strong>{L("toolInputHeading", "Guided letter builder")}</strong>}
          <span className="tool-index-summary">{letter.wordCount} words · about {letter.pageCount} {letter.pageCount === 1 ? "page" : "pages"} · § 1746 declaration</span>
        </div>
        {preset === "hardship" ? <button type="button" className="text-button" onClick={loadSample}>Load filled sample</button> : <p className="tool-topbar-disclaimer" data-tool-disclaimer>{DISCLAIMER}</p>}
      </div>

      <form className="ss-tool-body" data-split onSubmit={onBuild} noValidate>
        <div className="ss-tool-part" data-part="input">
          {draftWarning && <p className="tool-error-summary" role="alert">{draftWarning}</p>}
          <div className="ss-fields tool-fields" data-columns="2">
            {preset !== "hardship" && settings}
            {textField("writer-name", L("writerNameLabel", "Your full legal name (writer)"), "writerName", "Maria Elena Lopez")}
            {textField("applicant-name", L("applicantNameLabel", "Applicant's full name"), "applicantName", "Daniel Reyes")}
            {textField("relationship", L("relationshipLabel", "Your relationship to the applicant"), "relationship", "Aunt of the applicant")}
            {textField("known-duration", L("knownDurationLabel", "How long you have known them"), "knownDuration", "18 years")}
            {preset === "i-751-rfe-affidavit" && textField("case-number", "Case or receipt number from the RFE", "caseNumber", "A-Number or receipt number")}
            <div className="field-span-2">
              <div className="ss-field">
                <label className="ss-field-label" htmlFor="field-specific-facts">{preset === "hardship" ? "What did you see? What would change, and why?" : L("specificFactsLabel", "Specific facts you personally witnessed")}</label>
                <textarea
                  id="field-specific-facts"
                  className="ss-field-control facts-area"
                  name="specific-facts"
                  data-tool-input="specific-facts"
                  rows={2}
                  value={input.specificFacts}
                  placeholder="Give dates, places and what you personally saw..."
                  aria-invalid={Boolean(errors["specific-facts"]) || undefined}
                  aria-describedby={errors["specific-facts"] ? "err-specific-facts" : "hint-specific-facts"}
                  onChange={(e) => updateField("specificFacts", e.target.value)}
                />
                {errors["specific-facts"] ? (
                  <p className="field-error" id="err-specific-facts" data-field-error="specific-facts">{errors["specific-facts"]}</p>
                ) : (
                  <p className="field-hint" id="hint-specific-facts">{L("specificFactsHint", "Include dates, places and names. We keep your incident text verbatim.")}</p>
                )}
              </div>
            </div>
          </div>

          {state === "error" && (
            <div className="tool-error-summary" role="alert" data-tool-error="invalid_fields">
              <strong>{L("errorSummaryTitle", "Please check the highlighted fields")}</strong>
              <p>{L("validationNote", "Fields marked as missing are listed next to each control. Your previous letter stays below.")}</p>
            </div>
          )}

          <div className="capability-actions ss-action action-row">
            <button
              type="submit"
              className="ss-primary primary"
              data-jtbd-action
              aria-describedby={previewTips.length ? "letter-preview-tips" : undefined}
            >
              {state === "working" ? L("primaryWorkingLabel", "Formatting your letter…") : L("primaryBuildLabel", "Build my letter preview")}
            </button>
            <div className="quiet-actions">
              <button type="button" className="text-button" onClick={onUndo} disabled={!history.length}>{L("undoLabel", "Undo")}</button>
              <button type="button" className="text-button" onClick={onReset}>{L("resetLabel", "Clear")}</button>
            </div>
          </div>

          {previewTips.length > 0 && (
            <div className="preview-tips" id="letter-preview-tips" aria-live="polite">
              {previewTips.map((tip) => <p className="field-hint" key={tip}>{tip}</p>)}
            </div>
          )}

          <details className="ss-tool-more tool-more">
            <summary>{preset === "i-751-rfe-affidavit" ? "More options: recipient, sender details, § 1746 consent and optional notary block" : L("moreOptionsLabel", "More options: recipient, sender details and declaration")}</summary>
            {preset === "hardship" && <div className="ss-fields tool-fields" data-columns="2">{settings}</div>}
            <div className="ss-fields secondary-grid" data-columns="2">
              {textField("recipient", L("recipientLabel", "Recipient / agency"), "recipient", "U.S. Citizenship and Immigration Services")}
              {preset !== "i-751-rfe-affidavit" && textField("case-number", L("caseNumberLabel", "Case number (optional)"), "caseNumber", "A-Number or receipt number")}
              {textField("writer-address", L("writerAddressLabel", "Writer's address"), "writerAddress", "Street, city, state and ZIP")}
              {textField("writer-phone", L("writerPhoneLabel", "Writer's phone"), "writerPhone", "(555) 555-0100")}
              {textField("writer-email", L("writerEmailLabel", "Writer's email"), "writerEmail", "name@example.com")}
              {cleanSelect("consent", L("consentLabel", "Declaration consent"), "consent", [
                { value: "yes", label: "Yes — I attest these facts are true and correct" },
                { value: "no", label: "Not yet confirmed" },
              ])}
              <div className="ss-field">
                <label className="check-row" htmlFor="notary-option">
                  <input
                    id="notary-option"
                    type="checkbox"
                    checked={input.notary}
                    onChange={(e) => toggleNotary(e.target.checked)}
                  />
                  <span>{L("notaryLabel", "Add optional notary jurat block")}</span>
                </label>
              </div>
            </div>
          </details>
        </div>

        <div className="ss-tool-part preview-part" data-part="output" ref={paperRef}>
          <div className="preview-head">
            <span className="preview-label">{L("previewHeading", "Live formatted preview")}</span>
            <span className="draft-watermark-badge">{L("watermarkBadge", "Watermarked free preview")}</span>
          </div>
          {buildCount > 0 && state === "result" && (
            <p className="field-hint" role="status" key={buildCount}>Letter preview updated</p>
          )}
          <div className="paper-stage">
            <div className="paper-wrap">
              <article
                className="paper"
                data-tool-output
                data-build-seq={buildCount}
                aria-live="polite"
                style={!unlocked ? { userSelect: "none", WebkitUserSelect: "none" } : undefined}
                onCopy={!unlocked ? (e) => e.preventDefault() : undefined}
                onCut={!unlocked ? (e) => e.preventDefault() : undefined}
                onContextMenu={!unlocked ? (e) => e.preventDefault() : undefined}
              >
                <div className="watermark" aria-hidden="true">{DRAFT_MARK}</div>
                <div className="paper-body" style={{ position: "relative" }}>
                  <p className="p-date">{letter.dateLine}</p>
                  <p className="p-addr">{letter.recipientLines.map((line, i) => <span key={i}>{line}<br /></span>)}</p>
                  <p className="p-re"><strong>{letter.subjectLine}</strong></p>
                  {letter.referenceLine ? <p className="p-case">{letter.referenceLine}</p> : null}
                  <p className="p-salutation">{letter.salutation}</p>
                  {letter.paragraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                  <p className="p-decl-caption"><strong>{letter.declarationCaption}</strong></p>
                  {letter.declarationLines.map((line, i) => <p key={`d${i}`} className="p-declaration">{line}</p>)}
                  <p className="p-sign">{letter.closingLine}<br />{letter.signatureLines.map((line, i) => <span key={i}>{line}<br /></span>)}</p>
                  {letter.notaryLines.length > 0 && (
                    <div className="p-notary">
                      {letter.notaryLines.map((line, i) => <p key={i}>{line}</p>)}
                    </div>
                  )}
                  {!unlocked && (
                    <div
                      className="paper-locked-blur"
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: 0,
                        right: 0,
                        bottom: 0,
                        height: "50%",
                        backdropFilter: "blur(6px)",
                        WebkitBackdropFilter: "blur(6px)",
                        background: "linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 35%, rgba(255,255,255,0.92) 100%)",
                        pointerEvents: "none",
                        zIndex: 2,
                      }}
                    />
                  )}
                </div>
                <div className="paper-foot">{DISCLAIMER}</div>
              </article>
            </div>
          </div>

          <div className="export-panel">
            {unlocked ? (
              <div className="export-buttons">
                <button
                  type="button"
                  className="export-btn"
                  data-export="pdf"
                  onClick={() => downloadExport("pdf", true)}
                >
                  {exportStatus === "working" && exportKind === "pdf" ? "Preparing PDF…" : "Download clean PDF"}
                </button>
                <button
                  type="button"
                  className="export-btn"
                  data-export="docx"
                  onClick={() => downloadExport("docx", true)}
                >
                  {exportStatus === "working" && exportKind === "docx" ? "Preparing DOCX…" : "Download editable DOCX"}
                </button>
              </div>
            ) : (
              <p className="field-hint">Free partial preview (no free download). Read the opening and structure above.</p>
            )}
            <p className="export-status" role="status" aria-live="polite">
              {exportStatus === "done" ? L("downloadStartedLabel", "Your download has started.") : exportStatus === "error" ? L("exportErrorLabel", "Export failed. Your letter is unchanged — try again.") : unlocked ? "Clean PDF and editable DOCX export unlocked." : "Read-only preview · Edit the fields to update the letter. The lower half is blurred."}
            </p>
            {/* A link to pricing is not a displayed paywall or a checkout action. */}
            <div className="unlock-note">
              <p>{L("paidNotice", "Clean export options and one-time prices are listed on the")} <a href="/pricing/">{L("pricingPageLabel", "pricing page")}</a>{L("paidNoticeTail", " — the free partial preview stays open, and nothing is charged unless you start checkout.")}</p>
            </div>
          </div>
        </div>
      </form>

      <div className="tool-sample-bar" data-shipsite-sample="filled-sample">
        <span aria-live="polite">{sampleNotice || (isSample ? "Showing a labeled sample letter with realistic details." : "Showing your letter.")} Edit any field or restore the sample — nothing is uploaded.</span>
        {preset === "hardship" ? <span data-tool-disclaimer>{DISCLAIMER}</span> : <button type="button" className="text-button" onClick={loadSample}>Load filled sample</button>}
      </div>
    </section>
  );
}
