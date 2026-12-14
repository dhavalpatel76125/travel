import Link from "next/link";
import { formatMonth, shiftMonth } from "@/app/admin/_lib/format";
import { pageHref } from "./pagination";

function Arrow({ d }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Month chooser (GET form): previous / next links and a month field. `path` is the page to load.
 * `keep` = other filters the previous / next links carry over; `children` = more fields in the same form;
 * `after` = shown after the button (a "Clear filters" link).
 */
export function MonthPicker({ path, month, className = "mb-8", keep = {}, children, after, submitLabel = "Show month" }) {
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  return (
    <form action={path} method="get" className={`no-print flex flex-wrap items-end gap-3 ${className}`}>
      <div className="min-w-0 max-w-full">
        <label htmlFor="month" className="label">
          Month
        </label>
        <div className="flex items-center gap-2">
          <Link
            href={pageHref(path, { month: prev, ...keep })}
            className="btn btn-secondary h-12 w-12 shrink-0 px-0"
            aria-label={`Previous month, ${formatMonth(prev)}`}
            title="Previous month"
          >
            <Arrow d="M10 3L5 8l5 5" />
          </Link>
          <input
            id="month"
            name="month"
            type="month"
            defaultValue={month}
            required
            pattern="\d{4}-\d{2}"
            placeholder="YYYY-MM"
            className="field w-auto min-w-0 flex-1 sm:w-[190px] sm:flex-none"
          />
          <Link
            href={pageHref(path, { month: next, ...keep })}
            className="btn btn-secondary h-12 w-12 shrink-0 px-0"
            aria-label={`Next month, ${formatMonth(next)}`}
            title="Next month"
          >
            <Arrow d="M6 3l5 5-5 5" />
          </Link>
        </div>
      </div>
      {children}
      <button type="submit" className="btn btn-secondary h-12">
        {submitLabel}
      </button>
      {after}
    </form>
  );
}
