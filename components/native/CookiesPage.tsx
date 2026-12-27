import content from "@/content/cookies.json";
import { LegalPageLayout } from "./LegalLayout";

export function CookiesPage() {
  return <LegalPageLayout route="/cookies/" title={content.h1} lead={content.heroText} sections={content.sections} />;
}
