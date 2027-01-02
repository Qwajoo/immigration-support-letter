export const DISCLAIMER =
  "This tool is a document drafting and formatting utility, not a law firm, and does not provide legal advice.";
export const DRAFT_MARK = "DRAFT PREVIEW";
export const DECLARATION_INSIDE_US =
  "I declare under penalty of perjury that the foregoing is true and correct.";
export const DECLARATION_OUTSIDE_US =
  "I declare under penalty of perjury under the laws of the United States of America that the foregoing is true and correct.";
export const DECLARATION_NON_US =
  "I declare that the statements made in this letter are true and correct to the best of my knowledge and belief.";

export const SCENARIOS = [
  "Family sponsorship support",
  "Extreme hardship",
  "Bona fide relationship",
  "Employment support",
] as const;

export type Scenario = (typeof SCENARIOS)[number];

export interface LetterInput {
  scenario: string;
  destination: string;
  signingLocation: string;
  writerName: string;
  applicantName: string;
  relationship: string;
  knownDuration: string;
  letterDate: string;
  recipient: string;
  caseNumber: string;
  writerAddress: string;
  writerPhone: string;
  writerEmail: string;
  specificFacts: string;
  consent: string;
  notary: boolean;
  applicantANumber?: string;
  writerStatus?: string;
}

export const SAMPLE_INPUT: LetterInput = {
  scenario: "Family sponsorship support",
  destination: "United States",
  signingLocation: "Inside the United States",
  writerName: "Daniel Reyes",
  applicantName: "Maria Elena Lopez",
  relationship: "Cousin",
  knownDuration: "18 years",
  letterDate: "December 27, 2026",
  recipient: "U.S. Citizenship and Immigration Services",
  caseNumber: "",
  writerAddress: "742 Evergreen Avenue, San Antonio, TX 78205",
  writerPhone: "(210) 555-0148",
  writerEmail: "daniel.reyes@example.com",
  specificFacts:
    "In June 2022, I helped Maria Elena Lopez move into her apartment on Alder Street in San Antonio, Texas, and stayed for a week to help care for her daughter Sofia after her surgery.\n" +
    "On November 19, 2023, I drove Maria Elena Lopez to her follow-up appointment at the community health clinic on Zarzamora Street in San Antonio and sat with her through the visit.\n" +
    "Since January 2024, Maria Elena Lopez has hosted our family dinner at her home on Alder Street on the first Sunday of every month, and I have attended nearly every dinner to help cook and clean up.",
  consent: "yes",
  notary: false,
  applicantANumber: "A-123456789",
  writerStatus: "U.S. citizen by birth",
};

export const FAMILY_SAMPLE_EVENT = "isl:load-family-sample";

// Complete fictional family sponsorship preset: Daniel Reyes (cousin, U.S. citizen
// by birth) writing for Maria Elena Lopez (A-Number A-123456789).
export const FAMILY_SAMPLE_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  applicantANumber: "A-123456789",
  writerStatus: "U.S. citizen by birth",
  notary: false,
};

// Second fictional family sponsorship example for the page's annotated body
// sample: a different writer, applicant, timeline and set of incidents from the
// builder's default preset, so the page does not state the builder's sample
// facts twice.
export const FAMILY_BODY_SAMPLE_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  writerName: "Miguel Herrera",
  applicantName: "Lucia Herrera",
  relationship: "Uncle",
  knownDuration: "12 years",
  letterDate: "January 9, 2027",
  writerAddress: "2306 Buena Vista Street, San Antonio, TX 78207",
  writerPhone: "(210) 555-0172",
  writerEmail: "miguel.herrera@example.com",
  applicantANumber: "A-098765432",
  writerStatus: "U.S. citizen by naturalization",
  specificFacts:
    "In March 2021, I helped Lucia Herrera and her two children move from Corpus Christi into their rented home on Palm Grove Lane in San Antonio, and my son and I carried furniture for the whole weekend.\n" +
    "On February 8, 2024, I drove Lucia Herrera to the Social Security office on South Santa Rosa Avenue in San Antonio to replace a lost card, and I waited with her for two hours.\n" +
    "Since September 2022, Lucia Herrera has joined our monthly Sunday barbecue at O. P. Schnabel Park, and I have watched her help my elderly mother walk from the parking lot to the pavilion nearly every time.",
  consent: "yes",
  notary: false,
};

// Fictional I-751 friend-witness preset: a close friend of both spouses writing
// under 28 U.S.C. § 1746 about firsthand time spent with the couple.
export const I751_SUPPORT_SAMPLE_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  scenario: "Bona fide relationship",
  destination: "United States",
  signingLocation: "Inside the United States",
  recipient: "U.S. Citizenship and Immigration Services",
  writerName: "Elena Torres",
  writerAddress: "4128 Cesar Chavez Street, Austin, TX 78702",
  writerEmail: "elena.torres@example.com",
  writerPhone: "+1 (512) 555-0148",
  applicantName: "Sofia Alvarez",
  applicantANumber: "A-123456789",
  relationship: "Close friend of both spouses",
  knownDuration: "7 years",
  writerStatus: "U.S. citizen by birth",
  specificFacts:
    "In June 2019, I met Sofia Alvarez and her husband Daniel Reyes at a neighborhood cookout in Austin, Texas, and I have spent time with them together every month since then.\n" +
    "In August 2021, I attended Sofia Alvarez and Daniel Reyes's wedding ceremony and reception in San Antonio, Texas, and helped both families set up the tables and greet guests.\n" +
    "On October 12, 2025, I stayed at Sofia and Daniel's home in Austin to help with their home repairs and saw how they share household expenses, daily routines and care for Daniel's parents.",
  consent: "yes",
  notary: false,
};

// Fictional I-751 RFE bona fide marriage affidavit preset, kept in the pure
// engine module so Server Components can build verified output at prerender.
export const I751_RFE_AFFIDAVIT_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  scenario: "Bona fide relationship",
  destination: "United States",
  signingLocation: "Inside the United States",
  recipient: "U.S. Citizenship and Immigration Services",
  writerName: "Daniel Reyes",
  applicantName: "Elena Vargas",
  applicantANumber: "",
  relationship: "Close friend of both spouses",
  knownDuration: "6 years",
  letterDate: "January 2, 2027",
  caseNumber: "IOE-0000000001",
  writerAddress: "1815 Fulton Avenue, Sacramento, CA 95825",
  writerPhone: "(916) 555-0137",
  writerEmail: "daniel.reyes@example.com",
  writerStatus: "",
  specificFacts: [
    "In October 2022, I helped Elena Vargas and Michael Chen move boxes into their shared apartment on Del Paso Boulevard in Sacramento, California, and ate dinner with them there afterward.",
    "On April 16, 2023, I attended a family barbecue hosted by Elena Vargas and Michael Chen at their Sacramento apartment, where I met relatives from both families.",
    "Since January 2024, I have visited Elena Vargas and Michael Chen at their home about twice a month and seen them share household costs, cooking, and care for their dog.",
  ].join("\n"),
  consent: "yes",
  notary: false,
};

export const BLANK_INPUT: LetterInput = {
  ...SAMPLE_INPUT,
  writerName: "",
  applicantName: "",
  relationship: "",
  knownDuration: "",
  caseNumber: "",
  writerPhone: "",
  specificFacts: "",
  consent: "yes",
  notary: false,
  applicantANumber: "",
  writerStatus: "",
};

export const INPUT_ID_TO_KEY: Record<string, keyof LetterInput> = {
  scenario: "scenario",
  destination: "destination",
  "signing-location": "signingLocation",
  "writer-name": "writerName",
  "applicant-name": "applicantName",
  relationship: "relationship",
  "known-duration": "knownDuration",
  "letter-date": "letterDate",
  recipient: "recipient",
  "case-number": "caseNumber",
  "writer-address": "writerAddress",
  "writer-phone": "writerPhone",
  "writer-email": "writerEmail",
  "specific-facts": "specificFacts",
  consent: "consent",
};

export interface LetterPartIndex {
  id: string;
  labelKey: string;
  present: boolean;
}

export interface FormattedLetter {
  dateLine: string;
  recipientLines: string[];
  subjectLine: string;
  referenceLine: string;
  salutation: string;
  paragraphs: string[];
  declarationCaption: string;
  declarationLines: string[];
  closingLine: string;
  signatureLines: string[];
  notaryLines: string[];
  plainText: string;
  wordCount: number;
  pageCount: number;
  index: LetterPartIndex[];
}

export function normalizeDateLabel(raw: string): string {
  const value = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      });
    }
  }
  return value;
}

function scenarioPurpose(s: string): { noun: string; focus: string } {
  switch (s) {
    case "Extreme hardship":
      return {
        noun: "letter of support concerning extreme hardship",
        focus:
          "I am writing to describe the practical and emotional consequences I have personally seen and to explain why this support matters to my family.",
      };
    case "Bona fide relationship":
      return {
        noun: "letter attesting to a bona fide relationship",
        focus:
          "I am writing to share firsthand observations of the genuine nature of this relationship and the everyday life I have witnessed firsthand.",
      };
    case "Employment support":
      return {
        noun: "employment and character support letter",
        focus:
          "I am writing to describe the applicant's reliability, character and contributions that I have observed directly over time.",
      };
    default:
      return {
        noun: "family support letter",
        focus:
          "I am writing to support this application based on my personal knowledge of the applicant and our family circumstances.",
      };
  }
}

function buildParagraphs(input: LetterInput): string[] {
  const w = input.writerName.trim();
  const a = input.applicantName.trim();
  const rel = input.relationship.trim();
  const dur = input.knownDuration.trim();
  const facts = input.specificFacts.trim().replace(/\s+/g, " ");
  const purpose = scenarioPurpose(input.scenario);
  const dest = input.destination.trim() || "United States";

  const statusClause = input.writerStatus?.trim() ? ` I am a ${input.writerStatus.trim()}.` : "";
  const identityLine =
    dest === "United States"
      ? `My name is ${w}.${statusClause} I live at ${input.writerAddress.trim() || "the address listed above"}${
          input.writerEmail.trim() ? `, and my email address is ${input.writerEmail.trim()}` : ""
        }.`
      : `My name is ${w}. I live at ${input.writerAddress.trim() || "the address listed above"}.`;

  const relationshipParagraph = `I have known ${a} for ${dur}, and our relationship is that of ${rel}. ${purpose.focus} I submit this ${purpose.noun} for ${dest} immigration purposes and ask that it be considered alongside the applicant's file.`;

  // Keep the writer's own incident text verbatim so dates, names and details match their account.
  const factsLines = input.specificFacts
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const closingParagraph =
    input.scenario === "Employment support"
      ? `Based on ${dur} of direct acquaintance, I am glad to confirm these observations about ${a}. Please contact me at ${input.writerEmail.trim() || "the email address above"}${
          input.writerPhone.trim() ? ` or ${input.writerPhone.trim()}` : ""
        } if you need to verify any detail in this letter.`
      : `I make this statement voluntarily and to the best of my personal knowledge. If you need clarification about the events described above, please contact me at ${input.writerEmail.trim() || "the email address above"}${
          input.writerPhone.trim() ? ` or ${input.writerPhone.trim()}` : ""
        }.`;

  return [identityLine, relationshipParagraph, ...factsLines.map((line) => `Specific example from my own knowledge: ${line}`), closingParagraph];
}

export function declarationFor(input: LetterInput): { lines: string[]; caption: string } {
  const dateLabel = normalizeDateLabel(input.letterDate) || input.letterDate.trim();
  if (input.destination === "United States" || !input.destination) {
    if (input.signingLocation === "Outside the United States") {
      return {
        caption: "28 U.S.C. § 1746(1) unsworn declaration — executed abroad",
        lines: [
          DECLARATION_OUTSIDE_US,
          `Date: ${dateLabel}`,
        ],
      };
    }
    return {
      caption: "28 U.S.C. § 1746 unsworn declaration",
      lines: [
        DECLARATION_INSIDE_US,
        `Executed within the United States on ${dateLabel}.`,
      ],
    };
  }
  return {
    caption:
      input.destination === "Canada"
        ? "Statement of truth (Canada)"
        : input.destination === "United Kingdom"
          ? "Statement of truth (United Kingdom)"
          : "Declaration of truth",
    lines: [
      DECLARATION_NON_US,
      `Signed on ${dateLabel}.`,
    ],
  };
}

export function buildLetter(input: LetterInput): FormattedLetter {
  const dateLine = normalizeDateLabel(input.letterDate) || input.letterDate.trim();
  const recipientLines = (input.recipient.trim() || "U.S. Citizenship and Immigration Services")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const aNum = input.applicantANumber?.trim() ? ` (A-Number: ${input.applicantANumber.trim().replace(/^A-?/i, "A-")})` : "";
  const subjectLine = `Re: ${scenarioPurpose(input.scenario).noun} for ${input.applicantName.trim()}${aNum}`;
  const referenceLine = input.caseNumber.trim()
    ? `Case / Receipt Number: ${input.caseNumber.trim()}`
    : "";
  const salutation =
    input.destination === "United States" ? "Dear Immigration Officer," : "Dear Sir or Madam,";
  const paragraphs = buildParagraphs(input);
  const declaration = declarationFor(input);
  const closingLine = "Sincerely,";
  const signatureLines = [
    "________________________________________",
    input.writerName.trim(),
    ...(input.writerAddress.trim() ? input.writerAddress.trim().split(/\n+/) : []),
    ...([
      input.writerPhone.trim() ? `Phone: ${input.writerPhone.trim()}` : "",
      input.writerEmail.trim() ? `Email: ${input.writerEmail.trim()}` : "",
    ].filter(Boolean) as string[]),
  ];
  const notaryLines = input.notary
    ? [
        "NOTARY JURAT (Optional)",
        "State / Country of ________________________ )",
        "County of ________________________________ )",
        `Subscribed and sworn to (or affirmed) before me on ${dateLine} by ${input.writerName.trim()}, proved to me on the basis of satisfactory evidence to be the person whose name is subscribed above.`,
        "________________________________________",
        "Signature of Notary Public        Commission expires: ____________",
      ]
    : [];

  const plainText = [
    DRAFT_MARK,
    dateLine,
    ...recipientLines,
    subjectLine,
    ...(referenceLine ? [referenceLine] : []),
    salutation,
    ...paragraphs,
    declaration.caption,
    ...declaration.lines,
    closingLine,
    ...signatureLines,
    ...(notaryLines.length ? notaryLines : []),
    DISCLAIMER,
  ].join("\n");

  const wordCount = plainText.trim().split(/\s+/).filter(Boolean).length;
  const estimatedLines = plainText.split("\n").reduce(
    (acc, line) => acc + Math.max(1, Math.ceil(line.length / 88)),
    0,
  );
  const pageCount = Math.max(1, Math.ceil(estimatedLines / 44));

  return {
    dateLine,
    recipientLines,
    subjectLine,
    referenceLine,
    salutation,
    paragraphs,
    declarationCaption: declaration.caption,
    declarationLines: declaration.lines,
    closingLine,
    signatureLines,
    notaryLines,
    plainText,
    wordCount,
    pageCount,
    index: [
      { id: "date", labelKey: "dateRecipient", present: Boolean(dateLine && recipientLines.length) },
      { id: "identity", labelKey: "writerIdentity", present: Boolean(input.writerName.trim() && input.writerAddress.trim()) },
      { id: "relationship", labelKey: "relationship", present: Boolean(input.relationship.trim() && input.knownDuration.trim()) },
      { id: "incidents", labelKey: "incidents", present: input.specificFacts.trim().length >= 40 },
      { id: "declaration", labelKey: "declaration", present: true },
      { id: "signature", labelKey: "signature", present: Boolean(input.writerName.trim()) },
      ...(input.notary ? [{ id: "notary", labelKey: "notary", present: true }] : []),
    ],
  };
}

export function validateLetterInput(input: LetterInput, errorLabels: Record<string, string>) {
  const errors: Record<string, string> = {};
  const requiredText: Array<[keyof LetterInput, string]> = [
    ["writerName", "writer-name"],
    ["applicantName", "applicant-name"],
    ["relationship", "relationship"],
    ["knownDuration", "known-duration"],
    ["letterDate", "letter-date"],
    ["recipient", "recipient"],
  ];
  for (const [key, id] of requiredText) {
    if (!String(input[key]).trim()) errors[id] = errorLabels[id] || "This field is required.";
  }
  const facts = input.specificFacts.trim();
  if (facts.length < 40) errors["specific-facts"] = errorLabels["specific-facts"] || "Add specific facts.";
  if (input.consent !== "yes") errors.consent = errorLabels.consent || "Please confirm.";
  if (input.writerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.writerEmail.trim())) {
    errors["writer-email"] = "Enter a valid email address (or leave it blank).";
  }
  return errors;
}
