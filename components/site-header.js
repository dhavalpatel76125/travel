import Link from "next/link";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

// Main action, worded the same everywhere: "Book a berth" -> the search form on the home page.
export const NAV = [
  { href: "/#route", label: "Route" },
  { href: "/#coach", label: "Coach" },
  { href: "/manage", label: "Manage booking" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg no-print">
      <div className="wrap flex h-[72px] items-center justify-between gap-6">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-paper focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="text-[15px] font-medium hover:text-action transition-colors">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/#book" className="btn btn-primary hidden sm:inline-flex">
            Book a berth
          </Link>
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}
