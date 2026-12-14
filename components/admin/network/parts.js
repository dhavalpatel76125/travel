// Small pieces shared by the network screens (buses, timings, stops, fares, settings).
// No hooks: usable in server and client components.
import Link from "next/link";
import { cn } from "@/lib/utils";
import { DbNotice } from "@/components/admin/ui";

/** Shown instead of a page when the database or the step-2 tables are missing. */
export function NetworkNotice({ state }) {
  if (state === "no-db") return <DbNotice />;
  return (
    <div className="card max-w-2xl p-6">
      <h2 className="h3">One more step in the database</h2>
      <p className="mt-2">
        Run <code className="text-[15px]">supabase/002_admin_network.sql</code> in the Supabase SQL Editor to manage buses,
        timings, stops and fares here.
      </p>
      <p className="meta mt-3">In Supabase open SQL Editor, paste the file, press Run, then reload this page.</p>
    </div>
  );
}

/** Confirmation line after a save or delete (from ?saved= / ?deleted=). */
export function SavedLine({ message }) {
  if (!message) return null;
  return (
    <p role="status" className="mb-6 rounded-sm bg-ok-soft px-4 py-3 text-ok">
      {message}
    </p>
  );
}

export function ActivePill({ active }) {
  return (
    <span className={cn("pill whitespace-nowrap", active ? "bg-ok-soft text-ok" : "bg-surface text-muted")}>
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function BackLink({ href, children }) {
  return (
    <p className="no-print mb-4 text-[14px]">
      <Link href={href} className="link inline-flex min-h-11 items-center">
        {children}
      </Link>
    </p>
  );
}

/** aria props for a field with an optional hint and error. */
export function describedBy(id, { hint, error } = {}) {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return {
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": ids.length ? ids.join(" ") : undefined,
  };
}

/** Label above, hint and error below. The input inside should spread describedBy(id, { hint, error }). */
export function Field({ id, label, hint, error, className, children }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="meta mt-1.5">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CheckboxField({ id, name = "active", label, hint, error, defaultChecked }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-medium">
        <input
          id={id}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          className="h-5 w-5 shrink-0 cursor-pointer accent-action"
          {...describedBy(id, { hint, error })}
        />
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="meta">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Links to the bookings that block a change (state.bookings = PNRs). */
export function BookingLinks({ pnrs }) {
  if (!pnrs?.length) return null;
  return (
    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {pnrs.map((pnr) => (
        <Link key={pnr} href={`/admin/bookings/${pnr}`} className="link -my-2 inline-block py-2 font-medium">
          {pnr}
        </Link>
      ))}
      <Link href="/admin/bookings" className="link -my-2 inline-block py-2">
        All bookings
      </Link>
    </p>
  );
}

/** Submit button, optional cancel link and the form's status line (role="status"). */
export function FormFooter({ state, pending, label, pendingLabel, cancelHref }) {
  const hasFieldErrors = state?.errors && Object.keys(state.errors).length > 0;
  const message = state?.error ?? (hasFieldErrors ? "Not saved. Check the fields marked in red." : "");
  return (
    <div className="mt-8 border-t border-line pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? pendingLabel : label}
        </button>
        {cancelHref ? (
          <Link href={cancelHref} className="btn btn-secondary">
            Cancel
          </Link>
        ) : null}
      </div>
      <div role="status" className="text-[14px]">
        {message ? (
          <div className="mt-4 rounded-sm bg-danger-soft px-4 py-3 text-danger">
            <p>{message}</p>
            <BookingLinks pnrs={state?.bookings} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Small square icon button (44px) for row tools: move up, move down, remove. */
export function IconButton({ label, onClick, disabled, path }) {
  return (
    <button
      type="button"
      className="btn btn-secondary h-11 w-11 shrink-0 px-0"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d={path} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export const ICON_PATHS = {
  up: "M8 13V3M3.5 7.5L8 3l4.5 4.5",
  down: "M8 3v10M3.5 8.5L8 13l4.5-4.5",
  remove: "M3.5 3.5l9 9M12.5 3.5l-9 9",
};

// ---------- labels ----------

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** [0..6] -> "Daily" or "Mon, Wed" */
export function daysText(days = []) {
  const set = new Set(days);
  if (set.size === 7) return "Daily";
  if (!set.size) return "No days";
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => DAY_NAMES[d]).join(", ");
}

/** 0 -> "", 1 -> "+1 day", 2 -> "+2 days" */
export function dayOffsetText(day) {
  return day ? `+${day} ${day === 1 ? "day" : "days"}` : "";
}

/** First value of a search param that matches `pattern`, or "". */
export function param(sp, key, pattern) {
  const v = Array.isArray(sp?.[key]) ? sp[key][0] : sp?.[key];
  return typeof v === "string" && pattern.test(v) ? v : "";
}
