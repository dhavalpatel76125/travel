// Pure helpers shared by the home page, search page, booking page, seats API and booking action.
// No server-only code: safe in client components too. Everything about the network takes `net` (lib/trips.js).
import {
  WEEKDAYS,
  addDays,
  berthFare,
  formatDate,
  isISODate,
  isStop,
  sellableSeats,
  servicesFor,
  stopIndex,
  stopName,
  todayIST,
} from "@/lib/trips";

/** A search param as a trimmed string ("" when missing or repeated oddly). */
export function param(v) {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" ? s.trim() : "";
}

/** First and last bookable travel dates, India time. */
export function bookingWindow(net) {
  const first = todayIST();
  return { first, last: addDays(first, Number(net.settings.bookingDaysAhead) || 0) };
}

/**
 * Validates a passenger journey: boarding stop, drop stop and travel date.
 * Returns { ok, errors: { from?, to?, date? }, from, to, date }.
 */
export function checkTrip(net, { from, to, date }) {
  const errors = {};
  const f = String(from ?? "").toUpperCase();
  const t = String(to ?? "").toUpperCase();
  const d = String(date ?? "");
  const { first, last } = bookingWindow(net);

  if (!isStop(net, f)) errors.from = "Choose the stop where you board";
  if (!isStop(net, t)) errors.to = "Choose the stop where you get off";
  else if (f === t) errors.to = `Choose a stop other than ${stopName(net, f)}`;
  if (!isISODate(d)) errors.date = "Choose a travel date";
  else if (d < first || d > last) errors.date = `Choose a date from ${formatDate(first)} to ${formatDate(last)}`;

  return { ok: Object.keys(errors).length === 0, errors, from: f, to: t, date: d };
}

/** True if the service is active (with an active bus) and runs from -> to in that order. */
export function servesJourney(net, serviceCode, from, to) {
  return servicesFor(net, from, to).some((s) => s.code === serviceCode);
}

/** A fare that can be sold: a positive number of rupees. */
export function validFare(fare) {
  return typeof fare === "number" && Number.isFinite(fare) && fare > 0;
}

/** Lowest and highest price of one sellable berth on the bus for a base fare: { min, max }. */
export function fareRange(bus, baseFare) {
  const prices = bus ? sellableSeats(bus).map((code) => berthFare(bus, baseFare, code)) : [];
  if (!prices.length) return { min: baseFare, max: baseFare };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** [{ seat, gender }] (may repeat a seat for two bookings on different parts of the route) -> { seat: gender }.
 * A seat taken by a female passenger on any overlapping part keeps "F". */
export function takenMap(list) {
  const map = {};
  for (const row of Array.isArray(list) ? list : []) {
    if (!row || typeof row.seat !== "string") continue;
    const g = row.gender === "F" ? "F" : row.gender || "";
    if (map[row.seat] !== "F") map[row.seat] = g;
  }
  return map;
}

/** URL query string for a journey. */
export function tripQuery({ from, to, date }) {
  return new URLSearchParams({ from, to, date }).toString();
}

// ---------- wording about the network (home page, footer, search) ----------

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** 4 -> "Four" (2-10 in words, larger numbers as digits). */
export function numberWord(n) {
  return NUMBER_WORDS[n] ?? String(n);
}

/** ["A", "B", "C"] -> "A, B and C" */
export function listNames(names) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Services customers can see: active, with an active bus, running on some weekday and calling at two or more active stops. */
export function liveServices(net) {
  return net.services.filter((s) => {
    if (!s.active || !(s.days ?? []).length || !net.buses.some((b) => b.code === s.bus_code && b.active)) return false;
    return visibleStops(net, s).length >= 2;
  });
}

/** The service's calls at active stops, in route order: [{ stop, time, day }]. */
export function visibleStops(net, service) {
  return service.stops.filter((s) => isStop(net, s.stop));
}

/** Weekdays (0 = Sunday) a service leaves `stopCode`: its running days shifted by the stop's day offset. */
export function daysAt(service, stopCode) {
  const i = stopIndex(service, stopCode);
  const offset = i === -1 ? 0 : service.stops[i].day ?? 0;
  return [...new Set((service.days ?? []).map((d) => (d + offset) % 7))];
}

/** [1, 3, 5] -> "Mon, Wed, Fri"; all seven -> "Daily". Monday first. */
export function daysLabel(days) {
  const set = new Set(days);
  if (set.size >= 7) return "Daily";
  return [...set]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => WEEKDAYS[d])
    .join(", ");
}

export function runsDaily(service) {
  return new Set(service.days ?? []).size >= 7;
}

/** The coach model to name in copy: the first active bus's model. */
export function coachModel(net) {
  return net.buses.find((b) => b.active && b.model)?.model ?? "AC sleeper";
}
