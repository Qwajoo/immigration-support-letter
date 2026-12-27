import content from "@/content/terms.json";
import { LegalPageLayout } from "./LegalLayout";

export function TermsPage() {
  return <LegalPageLayout route="/terms/" title={content.h1} lead={content.heroText} sections={content.sections} />;
}
