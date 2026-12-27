import { SiteEvents } from "@/components/SiteEvents";
import { AnalyticsTags } from "@/components/AnalyticsTags";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { siteConfig } from "@/lib/site-config";

export function SiteShell({ currentPath, children }: { currentPath?: string; children: React.ReactNode }) {
  const isPreview = process.env.NEXT_PUBLIC_BUILD_ENV !== "production";
  return (
    <div className="site-root">
      <a className="skip-link" href="#main">Skip to main content</a>
      {isPreview && <meta name="robots" content="noindex, nofollow" />}
      <SiteHeader config={siteConfig} currentPath={currentPath} />
      <main id="main">{children}</main>
      <SiteFooter config={siteConfig} />
      <SiteEvents />
      <AnalyticsTags />
    </div>
  );
}
