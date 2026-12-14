"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const ICONS = {
  dashboard: "M3 3h5v6H3zM10 3h5v3h-5zM10 8h5v7h-5zM3 11h5v4H3z",
  bookings: "M3 5.5h12v2a1.5 1.5 0 000 3v2H3v-2a1.5 1.5 0 000-3zM7 5.5v7",
  trips: "M3.5 3.5h11v9h-11zM3.5 9h11M6 12.5V14.5M12 12.5V14.5M6 6.5h6",
  expenses: "M4.5 2.5h9v13l-2-1.2-2.5 1.2-2.5-1.2-2 1.2zM7 6.5h4M7 9.5h4",
  reports: "M3 15h12M5 12V8M9 12V4M13 12V7",
  buses: "M4.5 2.5h9a1 1 0 011 1v9.5h-11V3.5a1 1 0 011-1zM3.5 8.5h11M5.5 13v2M12.5 13v2M6 10.75h.01M12 10.75h.01",
  timings: "M9 15.5a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM9 5.5V9l2.5 1.5",
  stops: "M9 15.5s-4.5-4.1-4.5-7.5a4.5 4.5 0 019 0c0 3.4-4.5 7.5-4.5 7.5zM9 9.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
  fares: "M2.5 3.5h6l7 7-5 5-7-7v-5zM6 6.5h.01",
  settings: "M3 5h6M12 5h3M10.5 3.5v3M3 9h2M8 9h7M6.5 7.5v3M3 13h8M14 13h1M12.5 11.5v3",
  website: "M7 3.5H4.5a1 1 0 00-1 1v9a1 1 0 001 1h9a1 1 0 001-1V11M10 3.5h4.5V8M14.5 3.5L8 10",
};

const ADMIN_LINKS = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/bookings", label: "Bookings", icon: "bookings" },
  { href: "/admin/trips", label: "Trips", icon: "trips" },
  { href: "/admin/buses", label: "Buses", icon: "buses" },
  { href: "/admin/timings", label: "Timings", icon: "timings" },
  { href: "/admin/stops", label: "Stops", icon: "stops" },
  { href: "/admin/fares", label: "Fares", icon: "fares" },
  { href: "/admin/expenses", label: "Expenses", icon: "expenses" },
  { href: "/admin/reports", label: "Reports", icon: "reports" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

function Icon({ name }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function isActive(pathname, href) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
}

export function AdminNav({ onNavigate }) {
  const pathname = usePathname() ?? "";
  const item = "flex h-11 items-center gap-3 rounded-sm px-3 text-[15px] font-medium transition-colors";
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      <ul className="flex flex-col gap-1">
        {ADMIN_LINKS.map((l) => {
          const active = isActive(pathname, l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(item, active ? "bg-action-soft text-action" : "text-ink hover:bg-surface")}
              >
                <Icon name={l.icon} />
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 border-t border-line pt-3">
        <Link href="/" onClick={onNavigate} className={cn(item, "text-muted hover:bg-surface hover:text-ink")}>
          <Icon name="website" />
          View website
        </Link>
      </div>
    </nav>
  );
}

/** Top-bar menu for screens under 1024px. `footer` is rendered under the links (the log out form). */
export function AdminMobileMenu({ footer }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="btn btn-secondary h-11 w-11 px-0"
        aria-expanded={open}
        aria-controls="admin-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
        </svg>
      </button>
      {open ? (
        <div id="admin-menu" className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t border-line bg-bg">
          <div className="px-5 py-4 sm:px-8">
            <AdminNav onNavigate={() => setOpen(false)} />
            {footer ? <div className="mt-4 border-t border-line pt-4">{footer}</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
