import content from "@/content/privacy.json";
import { LegalPageLayout } from "./LegalLayout";

export function PrivacyPage() {
  return <LegalPageLayout route="/privacy/" title={content.h1} lead={content.heroText} sections={content.sections} />;
}
