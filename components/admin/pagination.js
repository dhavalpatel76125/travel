// Page links for long admin lists: Previous / Next and compact page numbers (1 … 4 5 6 … 133).
// Server-safe (no hooks). Every link keeps the list's current filters.
import Link from "next/link";
import { cn } from "@/lib/utils";

/** `path` with the non-empty `params` and `page` (page 1 is left out) as the query string. */
export function pageHref(path, params, page = 1) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (k !== "page" && v !== "" && v != null) sp.set(k, String(v));
  }
  if (page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Page numbers to show around `page`; null marks a gap. */
export function pageList(page, pageCount) {
  const wanted = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);
  const out = [];
  let last = 0;
  for (const n of wanted) {
    if (n - last === 2) out.push(last + 1); // a gap of one page shows that page instead of "…"
    else if (n - last > 2) out.push(null);
    out.push(n);
    last = n;
  }
  return out;
}

const count = (n) => n.toLocaleString("en-IN");

/** "Showing 26–50 of 3,312 bookings". noun = [singular, plural]. */
export function pageSummary({ page, perPage, total, noun }) {
  const [one, many] = noun;
  if (total === 1) return `1 ${one}`;
  if (total <= perPage) return `${count(total)} ${many}`;
  const first = (page - 1) * perPage + 1;
  const last = Math.min(total, page * perPage);
  return `Showing ${count(first)}–${count(last)} of ${count(total)} ${many}`;
}

function Arrow({ d }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="hidden sm:block">
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const step = "btn btn-secondary h-11 px-3 text-[15px] sm:px-4";

/** Nothing when everything fits on one page. */
export function Pagination({ path, params, page, pageCount, className }) {
  if (pageCount <= 1) return null;
  const prev = page > 1 ? pageHref(path, params, page - 1) : null;
  const next = page < pageCount ? pageHref(path, params, page + 1) : null;
  const prevInner = (
    <>
      <Arrow d="M10 3L5 8l5 5" />
      Previous
    </>
  );
  const nextInner = (
    <>
      Next
      <Arrow d="M6 3l5 5-5 5" />
    </>
  );

  return (
    <nav aria-label="Pagination" className={cn("no-print mt-4 flex flex-wrap items-center justify-between gap-2", className)}>
      {prev ? (
        <Link href={prev} rel="prev" className={step}>
          {prevInner}
        </Link>
      ) : (
        <span aria-disabled="true" className={step}>
          {prevInner}
        </span>
      )}

      <ul className="hidden flex-wrap items-center justify-center gap-1 sm:flex">
        {pageList(page, pageCount).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={pageHref(path, params, n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={`Page ${n}`}
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center rounded-sm border px-2 text-[15px] font-medium tabular-nums transition-colors",
                  n === page ? "border-action bg-action-soft text-action" : "border-transparent hover:border-line-strong hover:bg-surface",
                )}
              >
                {count(n)}
              </Link>
            </li>
          ),
        )}
      </ul>
      <p className="meta tabular-nums sm:hidden">
        Page {count(page)} of {count(pageCount)}
      </p>

      {next ? (
        <Link href={next} rel="next" className={step}>
          {nextInner}
        </Link>
      ) : (
        <span aria-disabled="true" className={step}>
          {nextInner}
        </span>
      )}
    </nav>
  );
}
