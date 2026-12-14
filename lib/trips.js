// Pure helpers (no server-only code): safe in client components and node scripts.
// Everything about the network takes `net`, the object made by buildNetwork() (server: getNetwork() in lib/network.js).
// `net` is plain JSON, so a server component can pass it (or parts of it) to a client component as props.
//
// net = {
//   stops:    [{ code, name, lat, lng, sort, active }]        sorted by sort, then name
//   buses:    [{ code, name, model, reg_no, layout, lower_rows, upper_rows, blocked[], lower_extra, active }]
//   services: [{ code, bus_code, shift, stops: [{ stop, time, day }], days[], active }]
//   fares:    { "AMD-RJT": 500, ... }                           key = the two codes in alphabetical order
//   settings: { phone, whatsapp, holdMinutes, bookingDaysAhead, maxSeatsPerBooking, gstRate, refundRules[] }
//   source:   "db" | "defaults"
// }
import { DECKS, LAYOUTS, DEFAULT_NETWORK } from "./config.js";

const IST = "Asia/Kolkata";

// ---------- building the network ----------

/** Normalises raw rows (from the database or DEFAULT_NETWORK) into `net`. */
export function buildNetwork(raw = DEFAULT_NETWORK, source = "defaults") {
  const stops = [...(raw.stops ?? [])]
    .map((s) => ({ ...s, lat: s.lat == null ? null : Number(s.lat), lng: s.lng == null ? null : Number(s.lng), active: s.active !== false }))
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.name.localeCompare(b.name));
  const buses = [...(raw.buses ?? [])]
    .map((b) => ({ ...b, blocked: b.blocked ?? [], lower_extra: Number(b.lower_extra ?? 0), active: b.active !== false }))
    .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
  const services = [...(raw.services ?? [])]
    .map((s) => ({ ...s, days: s.days ?? [0, 1, 2, 3, 4, 5, 6], active: s.active !== false }))
    .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
  const fares = {};
  for (const f of raw.fares ?? []) {
    const [a, b, amount] = Array.isArray(f) ? f : [f.from_stop, f.to_stop, f.amount];
    fares[fareKey(a, b)] = Number(amount);
  }
  const settings = { ...DEFAULT_NETWORK.settings, ...(raw.settings ?? {}) };
  return { stops, buses, services, fares, settings, source };
}

export function fareKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

// ---------- dates (all "YYYY-MM-DD" strings, India time) ----------

export function todayIST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());
}

export function isISODate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
}

export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(dateStr) {
  return new Date(dateStr + "T00:00:00Z").getUTCDay();
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Exact instant of `time` ("HH:MM") on `dateStr` + `dayOffset` days, India time. */
export function istInstant(dateStr, time, dayOffset = 0) {
  return new Date(`${addDays(dateStr, dayOffset)}T${time}:00+05:30`);
}

export function formatDate(dateStr, opts = { weekday: "short", day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" }).format(new Date(dateStr + "T00:00:00Z"));
}

/** "21:00" -> "9:00 pm" */
export function formatTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function isTime(s) {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

export function formatINR(n) {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
}

/** Minutes -> "8 h 15 min" */
export function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// ---------- contact (from settings) ----------

export function contact(net) {
  const s = net.settings;
  const digits = String(s.phone ?? "").replace(/\D/g, "").slice(-10);
  return {
    phone: s.phone,
    phoneHref: `tel:+91${digits}`,
    whatsapp: s.whatsapp || `91${digits}`,
    whatsappHref: `https://wa.me/${s.whatsapp || `91${digits}`}`,
  };
}

// ---------- stops ----------

export function getStop(net, code) {
  return net.stops.find((s) => s.code === code) ?? null;
}

/** Active stops, in order. */
export function activeStops(net) {
  return net.stops.filter((s) => s.active);
}

export function isStop(net, code) {
  return net.stops.some((s) => s.code === code && s.active);
}

export function stopName(net, code) {
  return getStop(net, code)?.name ?? code;
}

// ---------- buses and services ----------

export function getBus(net, code) {
  return net.buses.find((b) => b.code === code) ?? null;
}

export function getService(net, code) {
  return net.services.find((s) => s.code === code) ?? null;
}

export function serviceBus(net, service) {
  return getBus(net, service.bus_code);
}

export function stopIndex(service, stopCode) {
  return service.stops.findIndex((s) => s.stop === stopCode);
}

/** Does the service leave its first stop on tripDate's weekday? */
export function runsOn(service, tripDate) {
  return (service.days ?? []).includes(weekdayOf(tripDate));
}

/** Active services (with an active bus) that stop at `from` and later at `to`. Day of week is checked by journey().runs. */
export function servicesFor(net, from, to) {
  return net.services.filter((s) => {
    if (!s.active || !serviceBus(net, s)?.active) return false;
    const a = stopIndex(s, from);
    const b = stopIndex(s, to);
    return a !== -1 && b !== -1 && a < b;
  });
}

export function fareFor(net, from, to) {
  return net.fares[fareKey(from, to)] ?? null;
}

/** Departure date of a service's run (its trip_date) for a passenger boarding at `from` on `travelDate`. */
export function tripDateFor(service, from, travelDate) {
  const stop = service.stops[stopIndex(service, from)];
  return addDays(travelDate, -stop.day);
}

export function stopDate(service, tripDate, code) {
  return addDays(tripDate, service.stops[stopIndex(service, code)].day);
}

export function stopInstant(service, tripDate, code) {
  const s = service.stops[stopIndex(service, code)];
  return istInstant(tripDate, s.time, s.day);
}

/** Segment a booking occupies, [fromIndex, toIndex), for the berth overlap check. */
export function segmentFor(service, from, to) {
  return [stopIndex(service, from), stopIndex(service, to)];
}

/** Everything a search result / booking page needs about one trip for one passenger journey. */
export function journey(net, service, from, to, travelDate) {
  const tripDate = tripDateFor(service, from, travelDate);
  const dep = stopInstant(service, tripDate, from);
  const arr = stopInstant(service, tripDate, to);
  const fromStop = service.stops[stopIndex(service, from)];
  const toStop = service.stops[stopIndex(service, to)];
  const bus = serviceBus(net, service);
  return {
    service,
    bus,
    from,
    to,
    travelDate,
    tripDate,
    runs: runsOn(service, tripDate),
    segment: segmentFor(service, from, to),
    departTime: fromStop.time,
    arriveTime: toStop.time,
    arriveDate: stopDate(service, tripDate, to),
    departAt: dep,
    arriveAt: arr,
    minutes: Math.round((arr - dep) / 60000),
    fare: fareFor(net, from, to), // base fare per berth; a lower-deck berth adds bus.lower_extra (berthFare)
    lowerExtra: bus?.lower_extra ?? 0,
    origin: service.stops[0].stop,
    destination: service.stops[service.stops.length - 1].stop,
  };
}

// ---------- berths ----------

export function layoutOf(bus) {
  return LAYOUTS[bus?.layout] ?? LAYOUTS["1+2"];
}

/** Decks the bus has (rows > 0). */
export function busDecks(bus) {
  return DECKS.filter((d) => (d.id === "L" ? bus.lower_rows : bus.upper_rows) > 0);
}

/** Rows of one deck: [{ left: ["L1"], right: ["L2", "L3"] }, ...], numbered row by row, left to right. */
export function deckRows(bus, deckId) {
  const { left, right } = layoutOf(bus);
  const per = left + right;
  const rows = deckId === "L" ? bus.lower_rows : bus.upper_rows;
  return Array.from({ length: rows }, (_, r) => {
    const n = (i) => `${deckId}${r * per + i + 1}`;
    return {
      left: Array.from({ length: left }, (_, i) => n(i)),
      right: Array.from({ length: right }, (_, i) => n(left + i)),
    };
  });
}

/** Every berth code of the bus (blocked ones included). */
export function busSeats(bus) {
  return busDecks(bus).flatMap((d) => deckRows(bus, d.id).flatMap((r) => [...r.left, ...r.right]));
}

export function isSeat(bus, code) {
  return busSeats(bus).includes(code);
}

export function isBlocked(bus, code) {
  return (bus.blocked ?? []).includes(code);
}

/** Berths that can be sold. */
export function sellableSeats(bus) {
  return busSeats(bus).filter((c) => !isBlocked(bus, c));
}

export function capacity(bus) {
  return sellableSeats(bus).length;
}

/** The other berth of a double (a group of 2 on one side of the aisle), or null. */
export function pairPartner(bus, code) {
  for (const d of busDecks(bus)) {
    for (const r of deckRows(bus, d.id)) {
      for (const side of [r.left, r.right]) {
        if (side.length === 2) {
          if (side[0] === code) return side[1];
          if (side[1] === code) return side[0];
        }
      }
    }
  }
  return null;
}

export function isLowerBerth(code) {
  return String(code).startsWith("L");
}

/** Price of one berth: base fare + the bus's lower-deck extra for a lower berth. */
export function berthFare(bus, baseFare, code) {
  return baseFare + (isLowerBerth(code) ? bus?.lower_extra ?? 0 : 0);
}

export function seatLabel(code) {
  return `${code} (${isLowerBerth(code) ? "Lower" : "Upper"})`;
}

// ---------- cancellation ----------

/** Refund for a booking if cancelled at `now`: { percent, amount, hoursLeft }. Uses settings.refundRules. */
export function refundFor(net, booking, now = new Date()) {
  const service = getService(net, booking.service_code);
  if (!service || stopIndex(service, booking.from_stop) === -1) return { percent: 0, amount: 0, hoursLeft: 0 };
  const boardAt = stopInstant(service, booking.trip_date, booking.from_stop);
  const hoursLeft = (boardAt - now) / 3600000;
  if (hoursLeft <= 0) return { percent: 0, amount: 0, hoursLeft };
  const rules = [...(net.settings.refundRules ?? [])].sort((a, b) => b.minHours - a.minHours);
  const rule = rules.find((r) => hoursLeft >= r.minHours) ?? { percent: 0 };
  return { percent: rule.percent, amount: Math.floor((booking.amount * rule.percent) / 100), hoursLeft };
}
