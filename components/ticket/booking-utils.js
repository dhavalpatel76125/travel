// Pure helpers for the pages after booking (pay, ticket, manage, track).
// No server-only imports: safe in server and client components.
// Helpers that need the live network take `net` first (see lib/trips.js).
import {
  formatDate,
  formatDuration,
  formatINR,
  getBus,
  getService,
  isISODate,
  isTime,
  seatLabel,
  stopIndex,
  stopInstant,
  stopName,
  todayIST,
} from "@/lib/trips";

const IST = "Asia/Kolkata";

/** "This booking expired because it was not paid within 10 minutes. The berths are free again." */
export function expiredText(holdMinutes) {
  const m = Number(holdMinutes);
  const within = Number.isFinite(m) && m > 0 ? `within ${m} ${m === 1 ? "minute" : "minutes"}` : "in time";
  return `This booking expired because it was not paid ${within}. The berths are free again.`;
}

/** " ld3f9a1c " -> "LD3F9A1C". Returns "" when the value cannot be a PNR. */
export function normalizePnr(raw) {
  const pnr = String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  return /^[A-Z0-9]{4,16}$/.test(pnr) ? pnr : "";
}

/** "+91 98765 43210" / "098765 43210" -> "9876543210". Returns the digits left over otherwise. */
export function normalizePhone(raw) {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

/** "9876543210" -> "98•••••210" */
export function maskPhone(raw) {
  const p = normalizePhone(raw);
  if (p.length < 6) return "•••••";
  return `${p.slice(0, 2)}${"•".repeat(Math.max(p.length - 5, 1))}${p.slice(-3)}`;
}

export function genderLabel(g) {
  const v = String(g ?? "").toUpperCase();
  if (v === "M" || v === "MALE") return "Male";
  if (v === "F" || v === "FEMALE") return "Female";
  if (!v) return "Not given";
  return String(g);
}

function fmt(date, opts) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, ...opts }).format(new Date(date));
}

/** "Mon, 14 Dec" or, with year, "Mon, 14 Dec 2026" (India time). */
export function istDate(date, withYear = false) {
  const base = fmt(date, { weekday: "short", day: "numeric", month: "short" });
  return withYear ? `${base} ${fmt(date, { year: "numeric" })}` : base;
}

/** "9:00 pm" (India time). */
export function istTime(date) {
  return fmt(date, { hour: "numeric", minute: "2-digit", hour12: true });
}

/** "Mon, 14 Dec 2026, 9:00 pm" (India time). */
export function istDateTime(date, withYear = true) {
  return `${istDate(date, withYear)}, ${istTime(date)}`;
}

/** A booking's trip_date ("YYYY-MM-DD") as "Mon, 14 Dec 2026". */
export function tripDateLabel(tripDate) {
  return isISODate(tripDate) ? `${formatDate(tripDate)} ${tripDate.slice(0, 4)}` : String(tripDate ?? "");
}

/** "Coach 1, Volvo AC sleeper", or "" when there is no bus. */
export function coachLabel(bus) {
  return bus ? [bus.name, bus.model].filter(Boolean).join(", ") : "";
}

/** True when the service still stops at the booking's boarding and drop points, in that order, with valid times. */
function serviceFits(service, b) {
  if (!service || !Array.isArray(service.stops)) return false;
  const a = stopIndex(service, b.from_stop);
  const z = stopIndex(service, b.to_stop);
  if (a === -1 || z === -1 || a >= z) return false;
  return [service.stops[a], service.stops[z]].every((s) => isTime(s.time) && Number.isFinite(Number(s.day ?? 0)));
}

/**
 * The passenger's journey for a booking row, read against the live network. Always returns an object.
 * Names come from the booking's stop codes (stopName falls back to the code).
 * timed: false when the service is gone or no longer stops at the booking's stops; then boardAt, arriveAt
 * and minutes are null and `upcoming` is judged from trip_date alone.
 */
export function bookingTrip(net, b) {
  const service = getService(net, b?.service_code);
  const bus = service ? getBus(net, service.bus_code) : null;
  const base = {
    service,
    bus,
    coach: coachLabel(bus),
    fromName: stopName(net, b.from_stop),
    toName: stopName(net, b.to_stop),
    tripDate: b.trip_date,
  };
  const fits = isISODate(b.trip_date) && serviceFits(service, b);
  const boardAt = fits ? stopInstant(service, b.trip_date, b.from_stop) : null;
  const arriveAt = fits ? stopInstant(service, b.trip_date, b.to_stop) : null;
  if (!boardAt || !arriveAt || Number.isNaN(boardAt.getTime()) || Number.isNaN(arriveAt.getTime())) {
    return {
      ...base,
      timed: false,
      boardAt: null,
      arriveAt: null,
      minutes: null,
      upcoming: isISODate(b.trip_date) && b.trip_date >= todayIST(),
    };
  }
  return {
    ...base,
    timed: true,
    boardAt,
    arriveAt,
    minutes: Math.round((arriveAt - boardAt) / 60000),
    upcoming: boardAt.getTime() > Date.now(),
  };
}

/** Passengers sorted by berth, with display labels. */
export function passengerRows(b) {
  const list = Array.isArray(b?.passengers) && b.passengers.length
    ? b.passengers
    : (b?.seats ?? []).map((seat) => ({ seat }));
  return list.map((p) => ({
    seat: p.seat,
    berth: p.seat ? seatLabel(p.seat) : "",
    name: p.name || "Passenger",
    age: p.age ?? "",
    gender: genderLabel(p.gender),
  }));
}

/** "L4, L5" */
export function berthList(b) {
  return (b?.seats ?? passengerRows(b).map((p) => p.seat)).join(", ");
}

/**
 * Plain, serialisable summary of a booking for display (safe to pass to client components:
 * no phone or email). Always returns an object; times are empty when `timed` is false.
 */
export function bookingSummary(net, b, trip = bookingTrip(net, b)) {
  return {
    pnr: b.pnr,
    status: b.status,
    serviceCode: b.service_code,
    coach: trip.coach,
    fromName: trip.fromName,
    toName: trip.toName,
    timed: trip.timed,
    dateLabel: tripDateLabel(b.trip_date),
    boardLabel: trip.timed ? istDateTime(trip.boardAt) : "",
    arriveLabel: trip.timed ? istDateTime(trip.arriveAt) : "",
    durationLabel: trip.timed ? formatDuration(trip.minutes) : "",
    passengers: passengerRows(b),
    amountLabel: formatINR(b.amount),
    boardsInFuture: trip.upcoming,
  };
}

// ---------- refund rules (settings.refundRules) ----------

function hoursText(n) {
  return `${n} ${n === 1 ? "hour" : "hours"}`;
}

/** Valid rules, highest minHours first, one per minHours (the first one wins, as in refundFor). */
function sortedRules(rules) {
  const list = (Array.isArray(rules) ? rules : [])
    .map((r) => ({ minHours: Number(r?.minHours), percent: Number(r?.percent) || 0 }))
    .filter((r) => Number.isFinite(r.minHours) && r.minHours >= 0)
    .sort((a, b) => b.minHours - a.minHours);
  return list.filter((r, i) => i === 0 || r.minHours !== list[i - 1].minHours);
}

/**
 * Refund rules as table rows, worded from the numbers:
 * [["24 hours or more before boarding", "90%"], ["6 to 24 hours", "50%"], ["Less than 6 hours", "No refund"]]
 */
export function refundRuleRows(rules) {
  const list = sortedRules(rules);
  const label = (percent) => (percent > 0 ? `${percent}%` : "No refund");
  if (!list.length) return [["Any time before boarding", "No refund"]];
  const rows = list.map((rule, i) => {
    const prev = list[i - 1];
    let when;
    if (i === 0) when = rule.minHours > 0 ? `${hoursText(rule.minHours)} or more before boarding` : "Any time before boarding";
    else if (rule.minHours > 0) when = `${rule.minHours} to ${prev.minHours} hours`;
    else when = `Less than ${hoursText(prev.minHours)}`;
    return [when, label(rule.percent)];
  });
  const last = list[list.length - 1];
  if (last.minHours > 0) rows.push([`Less than ${hoursText(last.minHours)}`, "No refund"]);
  return rows;
}

/** Why a cancellation `hoursLeft` before boarding gives no refund: "Boarding is less than 6 hours away, ...". */
export function noRefundText(rules, hoursLeft) {
  const above = sortedRules(rules).filter((r) => r.minHours > hoursLeft);
  if (!above.length) return "Cancelling now gives no refund.";
  const next = above[above.length - 1].minHours;
  return `Boarding is less than ${hoursText(next)} away, so cancelling now gives no refund.`;
}

export const STATUS_PILL = {
  confirmed: { label: "Confirmed", className: "bg-ok-soft text-ok" },
  cancelled: { label: "Cancelled", className: "bg-danger-soft text-danger" },
  pending: { label: "Not paid", className: "bg-warn-soft text-warn" },
  expired: { label: "Expired", className: "bg-surface text-muted" },
};
