// Pure helpers for the admin panel: India-time dates, months, money and labels. No server-only code.
import { addDays, formatINR, runsOn, todayIST } from "@/lib/trips";

const IST = "Asia/Kolkata";
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: IST });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** timestamptz (string or Date) -> "YYYY-MM-DD" in India time. */
export function istDate(ts) {
  return ts ? dayFmt.format(new Date(ts)) : null;
}

/** Start of an India-time day as a UTC ISO string, for timestamptz range filters. */
export function istStartUTC(date) {
  return new Date(`${date}T00:00:00+05:30`).toISOString();
}

/** timestamptz -> "14 Dec 2026, 9:05 pm" (India time). */
export function formatDateTimeIST(ts) {
  return ts ? dateTimeFmt.format(new Date(ts)) : "";
}

/** Money with a proper minus sign for negative values. */
export function inr(n) {
  const v = Math.round(Number(n) || 0);
  return v < 0 ? "−" + formatINR(-v) : formatINR(v);
}

/** Every "YYYY-MM-DD" from `from` to `to`, inclusive. */
export function datesBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// ---------- months ("YYYY-MM") ----------

export function isMonth(s) {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function currentMonth() {
  return todayIST().slice(0, 7);
}

export function monthStart(m) {
  return `${m}-01`;
}

export function monthEnd(m) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
}

export function shiftMonth(m, n) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
}

/** "2026-12" -> "December 2026" */
export function formatMonth(m) {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${m}-01T00:00:00Z`),
  );
}

// ---------- labels ----------

export const STATUS_LABELS = {
  confirmed: "Confirmed",
  pending: "Pending",
  cancelled: "Cancelled",
  expired: "Expired",
};

export function genderLabel(g) {
  const v = String(g ?? "").toUpperCase();
  if (v === "M") return "Male";
  if (v === "F") return "Female";
  if (v === "O") return "Other";
  return v ? String(g) : "Not given";
}

// ---------- network labels (net from getNetwork(); codes may belong to rows that were since deactivated or deleted) ----------

/** Coach name for a bus code: "Coach 1", "Coach 3 (inactive)", "C9 (deleted)"; no code = "Office". */
export function coachLabel(net, code) {
  if (!code) return "Office";
  const bus = net.buses.find((b) => b.code === code);
  if (!bus) return `${code} (deleted)`;
  return bus.active ? bus.name : `${bus.name} (inactive)`;
}

/** Every bus (active ones first) and Office, for coach selects: [{ value, label }]. Office has value "". */
export function coachOptions(net) {
  const buses = [...net.buses].sort((a, b) => Number(b.active) - Number(a.active));
  return [...buses.map((b) => ({ value: b.code, label: coachLabel(net, b.code) })), { value: "", label: "Office" }];
}

/** Why a timing is not running normally, or "" — for labels next to its code. */
export function timingFlag(net, service, date = null) {
  if (!service) return "deleted";
  const bus = net.buses.find((b) => b.code === service.bus_code);
  if (!service.active) return "inactive";
  if (!bus) return "coach deleted";
  if (!bus.active) return "coach inactive";
  if (date && !runsOn(service, date)) return "not scheduled this day";
  return "";
}

/** Stop name with "(inactive)" when the stop is switched off; unknown codes stay as they are. */
export function stopLabel(net, code) {
  const s = net.stops.find((x) => x.code === code);
  if (!s) return code;
  return s.active ? s.name : `${s.name} (inactive)`;
}

/** Text for a LIKE / ILIKE pattern: escapes \ % _ and drops * (PostgREST reads * as %). */
export function likeText(s) {
  return String(s ?? "")
    .replace(/\*/g, "")
    .replace(/[\\%_]/g, (c) => "\\" + c);
}

/** Positive whole page number from a query value; 1 when missing or invalid. */
export function pageParam(v) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : 1;
}

/** First value of a search param as a string. */
export function one(v) {
  return String((Array.isArray(v) ? v[0] : v) ?? "");
}
