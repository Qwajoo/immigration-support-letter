import content from "@/content/refund.json";
import { LegalPageLayout } from "./LegalLayout";

export function RefundPage() {
  return <LegalPageLayout route="/refund/" title={content.h1} lead={content.heroText} sections={content.sections} />;
}
