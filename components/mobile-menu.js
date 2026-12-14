"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function MobileMenu({ items }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        className="btn btn-secondary h-11 w-11 px-0"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
        </svg>
      </button>
      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-[72px] z-40 bg-bg" onClick={() => setOpen(false)}>
          <nav aria-label="Mobile" className="wrap flex flex-col pt-4">
            {items.map((item) => (
              <Link key={item.href} href={item.href} className="flex h-14 items-center border-b border-line text-[18px]">
                {item.label}
              </Link>
            ))}
            <Link href="/#book" className="btn btn-primary btn-lg mt-6 w-full">
              Book a berth
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
