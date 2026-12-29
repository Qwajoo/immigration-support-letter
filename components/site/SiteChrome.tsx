"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { siteConfig, type SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { DISCLAIMER } from "@/lib/letter-engine";
import { AccountArea } from "@/components/AccountArea";

const ui = uiStringsFor("en");

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const path = pathname || currentPath || "/";
  const nav = config.nav || [];

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a href="/" className="site-brand" aria-label={config.brandName}>
          <img src={config.brandLogo || "/brand/mark.png"} alt="" width={34} height={34} />
          <span>{config.brandName}</span>
        </a>
        <nav className="site-nav-desktop" aria-label="Primary">
          {nav.map((item: { label: string; href: string }) => (
            <a key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined}>
              {item.label}
            </a>
          ))}
          <a href="/contact/" aria-current={path === "/contact/" ? "page" : undefined}>Contact</a>
        </nav>
        <div className="site-header-actions">
          <a className="site-header-cta" href="/#tool">Build a letter</a>
          <AccountArea />
          <button
            type="button"
            className="site-menu-btn"
            aria-expanded={open}
            aria-controls="site-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open && (
        <nav id="site-mobile-nav" className="site-nav-mobile" aria-label="Mobile">
          {nav.map((item: { label: string; href: string }) => (
            <a key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined}>
              {item.label}
            </a>
          ))}
          <a href="/contact/" aria-current={path === "/contact/" ? "page" : undefined}>Contact</a>
          <a href="/#tool">Build a letter</a>
          <AccountArea layout="list" />
        </nav>
      )}
    </header>
  );
}

export function SiteFooter({ config = siteConfig }: { config?: SiteConfig }) {
  const groups = config.footerGroups || [];
  const allLinks = new Map<string, { label: string; href: string }>();
  for (const g of groups) for (const l of g.links || []) allLinks.set(l.href, l);
  for (const r of config.routes || []) {
    if (r.path === "/" || r.path.startsWith("/#")) continue;
    const label = r.navLabel || (r.path.split("/").filter(Boolean)[0] || "");
    allLinks.set(r.path, { label: label.charAt(0).toUpperCase() + label.slice(1), href: r.path });
  }
  const links = Array.from(allLinks.values());

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <p className="site-footer-title">Immigration Support Letter</p>
          <p className="site-footer-disclaimer">{DISCLAIMER}</p>
          <p className="site-footer-note">{(config.footerNote || "Not a law firm. Not affiliated with USCIS.").replace(DISCLAIMER, "").trim()}</p>
        </div>
        <nav className="site-footer-links" aria-label="Footer">
          {links.map((l) => (
            <a key={l.href} href={l.href}>{l.label}</a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
