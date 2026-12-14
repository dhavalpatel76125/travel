import "server-only";
// Network screens (buses, timings, stops, fares, settings): server-only queries, validation and saves.
// Server actions call these AFTER checking isAdmin() themselves. Every save validates every field here,
// on the server, and returns { values, errors?, error?, bookings? } to show on the form, or { ok: true, ... }.
import { db, isDbConfigured } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import { LAYOUTS } from "@/lib/config";
import { addDays, buildNetwork, busSeats, fareKey, getBus, getService, getStop, isTime, stopName, todayIST } from "@/lib/trips";

export const MISSING_TABLES =
  "Run supabase/002_admin_network.sql in the Supabase SQL Editor to manage buses, timings, stops and fares here.";

const NOT_READY = "The database is not ready. " + MISSING_TABLES;

/** For pages: { state: "no-db" | "no-tables" | "ready", net }. Uses getNetwork(), cached for the request. */
export async function loadNetwork() {
  if (!isDbConfigured()) return { state: "no-db", net: null };
  const net = await getNetwork();
  return { state: net.source === "db" ? "ready" : "no-tables", net };
}

function missingTable(error) {
  return error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? ""));
}

/**
 * For saves: the same as loadNetwork() but read fresh, without React's request cache. A server action that
 * redirects renders the next page in the same request, so if the action filled getNetwork()'s cache before
 * writing, that page would show the network as it was before the save.
 */
async function loadNetworkFresh() {
  if (!isDbConfigured()) return { state: "no-db", net: null };
  const c = db();
  const results = await Promise.all([
    c.from("stops").select("code,name,lat,lng,sort,active"),
    c.from("buses").select("code,name,model,reg_no,layout,lower_rows,upper_rows,blocked,lower_extra,active"),
    c.from("services").select("code,bus_code,shift,stops,days,active"),
    c.from("fares").select("from_stop,to_stop,amount"),
    c.from("settings").select("data").eq("id", 1).maybeSingle(),
  ]);
  if (results.some((r) => missingTable(r.error))) return { state: "no-tables", net: null };
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(failed.error.message);
  const [stops, buses, services, fares, settings] = results.map((r) => r.data);
  return { state: "ready", net: buildNetwork({ stops, buses, services, fares, settings: settings?.data }, "db") };
}

// ---------- small helpers ----------

const PAGE = 1000;

async function fetchAll(build) {
  const rows = [];
  for (let from = 0; ; ) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    if (!data.length) return rows;
    rows.push(...data);
    from += data.length;
  }
}

function text(fd, key) {
  return String(fd.get(key) ?? "").trim();
}

function money(s) {
  return String(s ?? "").replace(/[\s,₹]/g, "");
}

function wholeIn(s, min, max) {
  return /^-?\d+$/.test(String(s)) && Number(s) >= min && Number(s) <= max;
}

function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}

export function plural(n, one, many = one + "s") {
  return `${n} ${n === 1 ? one : many}`;
}

/** "A", "A and B", "A, B and C" */
export function listText(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Berth codes in bus order: lower deck first, then by number. */
export function sortBerths(codes) {
  return [...codes].sort((a, b) => a[0].localeCompare(b[0]) || Number(a.slice(1)) - Number(b.slice(1)));
}

function dbFailure(values, error, what) {
  return { values, error: `${what} was not saved: ${error.message}` };
}

/** Runs a save; an unexpected error (database down) comes back as a message on the form, keeping what was typed. */
async function guarded(values, failed, fn) {
  try {
    return await fn();
  } catch (err) {
    return { values, error: `${failed}: ${err?.message ?? "unknown error"}` };
  }
}

// ---------- bookings that limit what can change ----------

/**
 * Future bookings on these timings: confirmed, or pending with a hold that has not run out,
 * with a trip date from yesterday (India time) onwards.
 */
export async function futureBookings(serviceCodes) {
  if (!serviceCodes.length) return [];
  const since = addDays(todayIST(), -1);
  const rows = await fetchAll(() =>
    db()
      .from("bookings")
      .select("pnr, service_code, trip_date, from_stop, to_stop, seats, status, hold_until")
      .in("service_code", serviceCodes)
      .in("status", ["confirmed", "pending"])
      .gte("trip_date", since)
      .order("trip_date")
      .order("pnr"),
  );
  const now = Date.now();
  return rows.filter((b) => b.status === "confirmed" || (b.hold_until && new Date(b.hold_until).getTime() > now));
}

/** Future bookings per timing code: { LD101: 4 }. */
export async function futureBookingCounts(serviceCodes) {
  const counts = {};
  for (const b of await futureBookings(serviceCodes)) counts[b.service_code] = (counts[b.service_code] ?? 0) + 1;
  return counts;
}

/** Bookings of any status, ever, on a timing. */
export async function bookingCountForService(code) {
  const { count, error } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("service_code", code);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Bookings of any status, ever, that board or leave at a stop. */
export async function bookingCountForStop(code) {
  const { count, error } = await db()
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .or(`from_stop.eq.${code},to_stop.eq.${code}`);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// ---------- read-outs for pages ----------

/** Timings that use a bus (any status). */
export function timingsForBus(net, busCode) {
  return net.services.filter((s) => s.bus_code === busCode);
}

/** Timings that stop at a stop (any status). */
export function timingsForStop(net, stopCode) {
  return net.services.filter((s) => s.stops.some((x) => x.stop === stopCode));
}

/** Every pair of stops a timing sells, in travel order: [[from, to], ...]. */
export function timingPairs(service) {
  const pairs = [];
  for (let i = 0; i < service.stops.length; i++) {
    for (let j = i + 1; j < service.stops.length; j++) pairs.push([service.stops[i].stop, service.stops[j].stop]);
  }
  return pairs;
}

/** Pairs of a timing with no fare: [[from, to], ...]. */
export function missingFares(net, service) {
  return timingPairs(service).filter(([a, b]) => net.fares[fareKey(a, b)] == null);
}

/** { "AMD-RJT": ["LD101", ...] }: fare keys that active timings sell. */
export function faresNeeded(net) {
  const needed = {};
  for (const s of net.services) {
    if (!s.active) continue;
    for (const [a, b] of timingPairs(s)) (needed[fareKey(a, b)] ??= []).push(s.code);
  }
  for (const k of Object.keys(needed)) needed[k] = [...new Set(needed[k])];
  return needed;
}

// ---------- buses ----------

const BUS_CODE = /^[A-Z0-9-]{1,10}$/;
const REG_NO = /^[A-Z0-9][A-Z0-9 -]{2,18}[A-Z0-9]$/;

export function readBusForm(fd) {
  return {
    original: text(fd, "original").toUpperCase(),
    code: text(fd, "code").toUpperCase(),
    name: text(fd, "name").replace(/\s+/g, " "),
    model: text(fd, "model").replace(/\s+/g, " "),
    reg_no: text(fd, "reg_no").toUpperCase().replace(/\s+/g, " "),
    layout: text(fd, "layout"),
    lower_rows: text(fd, "lower_rows"),
    upper_rows: text(fd, "upper_rows"),
    lower_extra: money(fd.get("lower_extra")),
    active: fd.has("active"),
    blocked: [...new Set(fd.getAll("blocked").map((v) => String(v).trim().toUpperCase()).filter(Boolean))],
  };
}

/** Field checks only (no database). Returns { errors, bus } where bus is the row to save (without code when editing). */
export function validateBus(v, net, editing) {
  const errors = {};
  if (!editing) {
    if (!BUS_CODE.test(v.code)) errors.code = "Use 1 to 10 capital letters, digits or hyphens, for example C3";
    else if (getBus(net, v.code)) errors.code = `There is already a bus with the code ${v.code}`;
  }
  if (v.name.length < 2 || v.name.length > 40) errors.name = "Enter a name of 2 to 40 characters, for example Coach 3";
  if (v.model.length < 2 || v.model.length > 60) errors.model = "Enter the model, for example Volvo AC sleeper";
  if (v.reg_no && !REG_NO.test(v.reg_no)) errors.reg_no = "Use capital letters, digits and spaces, for example GJ 03 AB 1234";
  if (!LAYOUTS[v.layout]) errors.layout = "Choose a layout";
  const lowerOk = wholeIn(v.lower_rows, 0, 15);
  const upperOk = wholeIn(v.upper_rows, 0, 15);
  if (!lowerOk) errors.lower_rows = "Enter a whole number from 0 to 15";
  if (!upperOk) errors.upper_rows = "Enter a whole number from 0 to 15";
  if (lowerOk && upperOk && Number(v.lower_rows) + Number(v.upper_rows) === 0) {
    errors.upper_rows = "The bus needs at least one row of berths";
  }
  if (!wholeIn(v.lower_extra, 0, 5000)) errors.lower_extra = "Enter whole rupees from 0 to 5000";

  const bus = {
    name: v.name,
    model: v.model,
    reg_no: v.reg_no || null,
    layout: v.layout,
    lower_rows: Number(v.lower_rows),
    upper_rows: Number(v.upper_rows),
    lower_extra: Number(v.lower_extra),
    active: v.active,
    blocked: [],
  };
  if (!errors.layout && !errors.lower_rows && !errors.upper_rows) {
    const seats = new Set(busSeats(bus));
    const stray = v.blocked.filter((c) => !seats.has(c));
    if (stray.length) errors.blocked = `${listText(sortBerths(stray))} ${stray.length === 1 ? "is" : "are"} not on this bus`;
    else if (v.blocked.length >= seats.size) errors.blocked = "Keep at least one berth for sale";
    bus.blocked = sortBerths(v.blocked.filter((c) => seats.has(c)));
  }
  return { errors, bus };
}

export async function saveBus(fd) {
  const values = readBusForm(fd);
  return guarded(values, "The bus was not saved", () => saveBusValues(values));
}

async function saveBusValues(values) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { values, error: NOT_READY };

  const editing = Boolean(values.original);
  const old = editing ? getBus(net, values.original) : null;
  if (editing && !old) return { values, error: "This bus no longer exists. Go back to the list of buses." };

  const { errors, bus } = validateBus(values, net, editing);
  if (hasErrors(errors)) return { values, errors };
  const code = editing ? old.code : values.code;

  if (editing) {
    const users = timingsForBus(net, code);
    if (!bus.active && old.active) {
      const activeUsers = users.filter((s) => s.active);
      if (activeUsers.length) {
        const codes = listText(activeUsers.map((s) => s.code));
        return {
          values,
          errors: {
            active: `${old.name} runs active ${activeUsers.length === 1 ? "timing" : "timings"} ${codes}. Give ${activeUsers.length === 1 ? "it" : "them"} another bus or deactivate ${activeUsers.length === 1 ? "it" : "them"} first.`,
          },
        };
      }
    }

    // Berths that disappear (fewer rows, another layout) or become "not for sale" must not be booked.
    const newSeats = new Set(busSeats(bus));
    const gone = busSeats(old).filter((c) => !newSeats.has(c));
    const nowBlocked = bus.blocked.filter((c) => !(old.blocked ?? []).includes(c));
    const affected = new Set([...gone, ...nowBlocked]);
    if (affected.size && users.length) {
      const hits = (await futureBookings(users.map((s) => s.code))).filter((b) => b.seats.some((s) => affected.has(s)));
      if (hits.length) {
        const berths = sortBerths([...new Set(hits.flatMap((b) => b.seats.filter((s) => affected.has(s))))]);
        return {
          values,
          error: `Not saved. ${berths.length === 1 ? "Berth" : "Berths"} ${listText(berths)} ${berths.length === 1 ? "has" : "have"} ${plural(hits.length, "future booking")}. Cancel or move ${hits.length === 1 ? "that booking" : "those bookings"} first, or keep ${berths.length === 1 ? "the berth" : "these berths"} for sale.`,
          bookings: hits.slice(0, 8).map((b) => b.pnr),
        };
      }
    }

    const { error } = await db().from("buses").update(bus).eq("code", code);
    if (error) return dbFailure(values, error, "The bus");
  } else {
    const { error } = await db().from("buses").insert({ code, ...bus });
    if (error?.code === "23505") return { values, errors: { code: `There is already a bus with the code ${code}` } };
    if (error) return dbFailure(values, error, "The bus");
  }
  return { ok: true, code, name: bus.name };
}

export async function deleteBus(rawCode) {
  return guarded(undefined, "The bus was not deleted", () => deleteBusCode(String(rawCode ?? "").trim().toUpperCase()));
}

async function deleteBusCode(code) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { error: NOT_READY };
  const bus = getBus(net, code);
  if (!bus) return { error: "This bus was not found. It may have been deleted already." };
  const users = timingsForBus(net, code);
  if (users.length) {
    return {
      error: `${bus.name} is used by ${users.length === 1 ? "timing" : "timings"} ${listText(users.map((s) => s.code))}, so it cannot be deleted. Deactivate it instead.`,
    };
  }
  const { error } = await db().from("buses").delete().eq("code", code);
  if (error?.code === "23503") return { error: `${bus.name} is used by a timing, so it cannot be deleted. Deactivate it instead.` };
  if (error) return { error: `The bus was not deleted: ${error.message}` };
  return { ok: true, code, name: bus.name };
}

// ---------- timings (services) ----------

const SERVICE_CODE = /^[A-Z0-9-]{2,12}$/;
export const MAX_TIMING_STOPS = 12;

export function readTimingForm(fd) {
  const codes = fd.getAll("stop_code").map((v) => String(v).trim().toUpperCase());
  const times = fd.getAll("stop_time").map((v) => String(v).trim());
  const daysAfter = fd.getAll("stop_day").map((v) => String(v).trim());
  const n = Math.max(codes.length, times.length, daysAfter.length);
  return {
    original: text(fd, "original").toUpperCase(),
    code: text(fd, "code").toUpperCase(),
    bus_code: text(fd, "bus_code").toUpperCase(),
    shift: text(fd, "shift"),
    active: fd.has("active"),
    days: [...new Set(fd.getAll("days").map((v) => String(v).trim()))],
    stops: Array.from({ length: n }, (_, i) => ({
      stop: codes[i] ?? "",
      time: (times[i] ?? "").slice(0, 5),
      day: daysAfter[i] ?? "0",
    })),
  };
}

/** Field checks only. Returns { errors, service } (service without code). errors.rows = { index: { stop, time, day } }. */
export function validateTiming(v, net, editing, old = null) {
  const errors = {};
  if (!editing) {
    if (!SERVICE_CODE.test(v.code)) errors.code = "Use 2 to 12 capital letters, digits or hyphens, for example LD301";
    else if (getService(net, v.code)) errors.code = `There is already a timing with the code ${v.code}`;
  }

  // An inactive bus or stop is allowed only on an inactive timing that already had it.
  const bus = getBus(net, v.bus_code);
  if (!bus) errors.bus_code = "Choose a bus";
  else if (!bus.active && v.active && bus.code === old?.bus_code) {
    errors.bus_code = `${bus.name} is inactive. Choose an active bus, or save this timing as inactive.`;
  } else if (!bus.active && bus.code !== old?.bus_code) errors.bus_code = `${bus.name} is inactive. Choose an active bus.`;

  if (!["day", "night"].includes(v.shift)) errors.shift = "Choose day or night";

  const days = v.days.filter((d) => /^[0-6]$/.test(d)).map(Number).sort((a, b) => a - b);
  if (days.length !== v.days.length || !days.length) errors.days = "Choose at least one day";

  const rows = {};
  const setRow = (i, key, msg) => ((rows[i] ??= {})[key] ??= msg);
  const oldCodes = new Set((old?.stops ?? []).map((s) => s.stop));
  const seen = new Map();
  let prev = null;
  v.stops.forEach((r, i) => {
    const stop = getStop(net, r.stop);
    if (!stop) setRow(i, "stop", "Choose a stop");
    else if (!stop.active && (v.active || !oldCodes.has(stop.code))) setRow(i, "stop", `${stop.name} is inactive. Choose an active stop.`);
    else if (seen.has(r.stop)) setRow(i, "stop", `${stop.name} is already stop ${seen.get(r.stop) + 1}`);
    if (stop && !seen.has(r.stop)) seen.set(r.stop, i);

    if (!isTime(r.time)) setRow(i, "time", "Enter the time as HH:MM");
    if (!/^[0-2]$/.test(r.day)) setRow(i, "day", "Choose +0, +1 or +2");
    else if (i === 0 && r.day !== "0") setRow(i, "day", "The first stop is on day +0");

    if (isTime(r.time) && /^[0-2]$/.test(r.day)) {
      const [h, m] = r.time.split(":").map(Number);
      const at = Number(r.day) * 1440 + h * 60 + m;
      if (prev && at <= prev.at) setRow(i, "time", `Must be later than the stop before (${prev.label})`);
      prev = { at, label: `${r.time}${r.day !== "0" ? `, +${r.day}` : ""}` };
    } else {
      prev = null;
    }
  });
  if (v.stops.length < 2) errors.stops = "Add at least two stops";
  else if (v.stops.length > MAX_TIMING_STOPS) errors.stops = `Use at most ${MAX_TIMING_STOPS} stops`;
  if (Object.keys(rows).length) {
    errors.rows = rows;
    errors.stops ??= "Check the stops marked in red";
  }

  const service = {
    bus_code: bus?.code ?? v.bus_code,
    shift: v.shift,
    active: v.active,
    days,
    stops: v.stops.map((r) => ({ stop: r.stop, time: r.time, day: Number(r.day) })),
  };
  return { errors, service };
}

export async function saveTiming(fd) {
  const values = readTimingForm(fd);
  return guarded(values, "The timing was not saved", () => saveTimingValues(values));
}

async function saveTimingValues(values) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { values, error: NOT_READY };

  const editing = Boolean(values.original);
  const old = editing ? getService(net, values.original) : null;
  if (editing && !old) return { values, error: "This timing no longer exists. Go back to the list of timings." };

  const { errors, service } = validateTiming(values, net, editing, old);
  if (hasErrors(errors)) return { values, errors };
  const code = editing ? old.code : values.code;

  if (editing) {
    const future = await futureBookings([code]);
    if (future.length) {
      const before = old.stops.map((s) => s.stop).join(">");
      const after = service.stops.map((s) => s.stop).join(">");
      if (before !== after) {
        return {
          values,
          errors: {
            stops: `This timing has ${plural(future.length, "future booking")}, so its stops and their order cannot change. You can still change the times and days. Old order: ${old.stops.map((s) => stopName(net, s.stop)).join(", ")}.`,
          },
        };
      }
      if (service.bus_code !== old.bus_code) {
        const bus = getBus(net, service.bus_code);
        const sellable = new Set(busSeats(bus).filter((c) => !(bus.blocked ?? []).includes(c)));
        const hits = future.filter((b) => b.seats.some((s) => !sellable.has(s)));
        if (hits.length) {
          const berths = sortBerths([...new Set(hits.flatMap((b) => b.seats.filter((s) => !sellable.has(s))))]);
          return {
            values,
            errors: {
              bus_code: `${bus.name} has no ${berths.length === 1 ? "berth" : "berths"} ${listText(berths)} for sale, and ${plural(hits.length, "future booking")} on this timing ${hits.length === 1 ? "uses" : "use"} ${berths.length === 1 ? "it" : "them"}. Keep the bus, or cancel or move those bookings first.`,
            },
            bookings: hits.slice(0, 8).map((b) => b.pnr),
          };
        }
      }
    }
    const { error } = await db().from("services").update(service).eq("code", code);
    if (error) return dbFailure(values, error, "The timing");
  } else {
    const { error } = await db().from("services").insert({ code, ...service });
    if (error?.code === "23505") return { values, errors: { code: `There is already a timing with the code ${code}` } };
    if (error) return dbFailure(values, error, "The timing");
  }
  return { ok: true, code };
}

export async function deleteTiming(rawCode) {
  return guarded(undefined, "The timing was not deleted", () => deleteTimingCode(String(rawCode ?? "").trim().toUpperCase()));
}

async function deleteTimingCode(code) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { error: NOT_READY };
  if (!getService(net, code)) return { error: "This timing was not found. It may have been deleted already." };
  const count = await bookingCountForService(code);
  if (count) {
    return { error: `Timing ${code} has ${plural(count, "booking")}, so it cannot be deleted. Deactivate it instead.` };
  }
  const { error } = await db().from("services").delete().eq("code", code);
  if (error) return { error: `The timing was not deleted: ${error.message}` };
  return { ok: true, code };
}

// ---------- stops ----------

const STOP_CODE = /^[A-Z]{2,5}$/;
const COORD = /^-?\d{1,3}(\.\d{1,8})?$/;

export function readStopForm(fd) {
  return {
    original: text(fd, "original").toUpperCase(),
    code: text(fd, "code").toUpperCase(),
    name: text(fd, "name").replace(/\s+/g, " "),
    lat: text(fd, "lat"),
    lng: text(fd, "lng"),
    sort: text(fd, "sort"),
    active: fd.has("active"),
  };
}

export function validateStop(v, net, editing) {
  const errors = {};
  if (!editing) {
    if (!STOP_CODE.test(v.code)) errors.code = "Use 2 to 5 capital letters, for example JMN";
    else if (getStop(net, v.code)) errors.code = `There is already a stop with the code ${v.code}`;
  }
  if (v.name.length < 2 || v.name.length > 40) errors.name = "Enter a name of 2 to 40 characters, for example Jamnagar";
  else if (net.stops.some((s) => s.code !== (editing ? v.original : v.code) && s.name.toLowerCase() === v.name.toLowerCase())) {
    errors.name = `There is already a stop called ${v.name}`;
  }

  if (v.lat || v.lng) {
    if (!v.lat) errors.lat = "Enter the latitude too, or leave both blank";
    else if (!COORD.test(v.lat) || Math.abs(Number(v.lat)) > 90) errors.lat = "Enter a number from -90 to 90, for example 22.3039";
    if (!v.lng) errors.lng = "Enter the longitude too, or leave both blank";
    else if (!COORD.test(v.lng) || Math.abs(Number(v.lng)) > 180) errors.lng = "Enter a number from -180 to 180, for example 70.8022";
  }
  if (!wholeIn(v.sort, -9999, 9999)) errors.sort = "Enter a whole number, for example 5";

  return {
    errors,
    stop: {
      name: v.name,
      lat: v.lat ? Number(v.lat) : null,
      lng: v.lng ? Number(v.lng) : null,
      sort: Number(v.sort),
      active: v.active,
    },
  };
}

export async function saveStop(fd) {
  const values = readStopForm(fd);
  return guarded(values, "The stop was not saved", () => saveStopValues(values));
}

async function saveStopValues(values) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { values, error: NOT_READY };

  const editing = Boolean(values.original);
  const old = editing ? getStop(net, values.original) : null;
  if (editing && !old) return { values, error: "This stop no longer exists. Go back to the list of stops." };

  const { errors, stop } = validateStop(values, net, editing);
  if (hasErrors(errors)) return { values, errors };
  const code = editing ? old.code : values.code;

  if (editing) {
    if (!stop.active && old.active) {
      const activeUsers = timingsForStop(net, code).filter((s) => s.active);
      if (activeUsers.length) {
        return {
          values,
          errors: {
            active: `${old.name} is on active ${activeUsers.length === 1 ? "timing" : "timings"} ${listText(activeUsers.map((s) => s.code))}. Remove it from ${activeUsers.length === 1 ? "that timing" : "those timings"} or deactivate ${activeUsers.length === 1 ? "it" : "them"} first.`,
          },
        };
      }
    }
    const { error } = await db().from("stops").update(stop).eq("code", code);
    if (error) return dbFailure(values, error, "The stop");
  } else {
    const { error } = await db().from("stops").insert({ code, ...stop });
    if (error?.code === "23505") return { values, errors: { code: `There is already a stop with the code ${code}` } };
    if (error) return dbFailure(values, error, "The stop");
  }
  return { ok: true, code, name: stop.name };
}

export async function deleteStop(rawCode) {
  return guarded(undefined, "The stop was not deleted", () => deleteStopCode(String(rawCode ?? "").trim().toUpperCase()));
}

async function deleteStopCode(code) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { error: NOT_READY };
  const stop = getStop(net, code);
  if (!stop || !STOP_CODE.test(code)) return { error: "This stop was not found. It may have been deleted already." };
  const users = timingsForStop(net, code);
  if (users.length) {
    return {
      error: `${stop.name} is on ${users.length === 1 ? "timing" : "timings"} ${listText(users.map((s) => s.code))}, so it cannot be deleted. Remove it from ${users.length === 1 ? "that timing" : "those timings"} first.`,
    };
  }
  const count = await bookingCountForStop(code);
  if (count) {
    return { error: `${stop.name} has ${plural(count, "booking")}, so it cannot be deleted. Deactivate it instead.` };
  }
  const { error } = await db().from("stops").delete().eq("code", code);
  if (error) return { error: `The stop was not deleted: ${error.message}` };
  return { ok: true, code, name: stop.name };
}

// ---------- fares ----------

/** Every pair of active stops, in stop order: [{ key, from, to, label }]. Form field name: fare_<key>. */
export function farePairs(net) {
  const stops = net.stops.filter((s) => s.active);
  const pairs = [];
  for (let i = 0; i < stops.length; i++) {
    for (let j = i + 1; j < stops.length; j++) {
      pairs.push({ key: fareKey(stops[i].code, stops[j].code), label: `${stops[i].name} – ${stops[j].name}` });
    }
  }
  return pairs;
}

export function readFaresForm(fd, net) {
  const values = {};
  for (const p of farePairs(net)) values[p.key] = money(fd.get(`fare_${p.key}`));
  return values;
}

export function validateFares(values) {
  const errors = {};
  for (const [key, v] of Object.entries(values)) {
    if (v !== "" && !wholeIn(v, 1, 99999)) errors[key] = "Enter whole rupees from 1 to 99999, or leave it blank";
  }
  return errors;
}

export async function saveFares(fd) {
  return guarded(undefined, "The fares were not saved", () => saveFaresForm(fd));
}

async function saveFaresForm(fd) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { values: {}, error: NOT_READY };
  const values = readFaresForm(fd, net);
  const errors = validateFares(values);
  if (hasErrors(errors)) return { values, errors };

  const upserts = [];
  const deletes = [];
  for (const [key, v] of Object.entries(values)) {
    const [from_stop, to_stop] = key.split("-"); // fareKey: alphabetical, so from_stop < to_stop
    if (v === "") {
      if (net.fares[key] != null) deletes.push({ from_stop, to_stop });
    } else if (net.fares[key] !== Number(v)) {
      upserts.push({ from_stop, to_stop, amount: Number(v) });
    }
  }
  if (upserts.length) {
    const { error } = await db().from("fares").upsert(upserts, { onConflict: "from_stop,to_stop" });
    if (error) return { values, error: `The fares were not saved: ${error.message}` };
  }
  for (const d of deletes) {
    const { error } = await db().from("fares").delete().eq("from_stop", d.from_stop).eq("to_stop", d.to_stop);
    if (error) return { values, error: `The fares were not saved: ${error.message}` };
  }
  return { ok: true, changed: upserts.length + deletes.length };
}

// ---------- settings ----------

export const MAX_REFUND_RULES = 8;

/** "92749 66262" from any way of writing a 10-digit Indian mobile number, or null. */
export function normalisePhone(raw) {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `${d.slice(0, 5)} ${d.slice(5)}` : null;
}

export function readSettingsForm(fd) {
  const hours = fd.getAll("refund_hours").map((v) => String(v).trim());
  const percents = fd.getAll("refund_percent").map((v) => String(v).replace(/%/g, "").trim());
  const n = Math.max(hours.length, percents.length);
  return {
    phone: text(fd, "phone"),
    whatsapp: text(fd, "whatsapp"),
    holdMinutes: text(fd, "holdMinutes"),
    bookingDaysAhead: text(fd, "bookingDaysAhead"),
    maxSeatsPerBooking: text(fd, "maxSeatsPerBooking"),
    gstRate: text(fd, "gstRate").replace(/%/g, "").trim(),
    refundRules: Array.from({ length: n }, (_, i) => ({ minHours: hours[i] ?? "", percent: percents[i] ?? "" })),
  };
}

export function validateSettings(v) {
  const errors = {};
  const phone = normalisePhone(v.phone);
  if (!phone) errors.phone = "Enter a 10-digit Indian mobile number, for example 92749 66262";

  let whatsapp = String(v.whatsapp).replace(/\D/g, "");
  if (!whatsapp && phone) whatsapp = "91" + phone.replace(/\D/g, "");
  else if (/^[6-9]\d{9}$/.test(whatsapp)) whatsapp = "91" + whatsapp;
  if (v.whatsapp && !/^\d{11,15}$/.test(whatsapp)) {
    errors.whatsapp = "Enter the number with the country code, for example 919274966262, or leave it blank";
  }

  if (!wholeIn(v.holdMinutes, 5, 30)) errors.holdMinutes = "Enter whole minutes from 5 to 30";
  if (!wholeIn(v.bookingDaysAhead, 1, 90)) errors.bookingDaysAhead = "Enter whole days from 1 to 90";
  if (!wholeIn(v.maxSeatsPerBooking, 1, 10)) errors.maxSeatsPerBooking = "Enter a whole number from 1 to 10";
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(v.gstRate) || Number(v.gstRate) > 28) errors.gstRate = "Enter a rate from 0 to 28, for example 5";

  const rows = {};
  const rules = [];
  const filled = v.refundRules.map((r, i) => ({ ...r, i })).filter((r) => r.minHours !== "" || r.percent !== "");
  const seen = new Set();
  for (const r of filled) {
    const e = {};
    if (!wholeIn(r.minHours, 0, 720)) e.minHours = "Enter whole hours from 0 to 720";
    else if (seen.has(Number(r.minHours))) e.minHours = "This number of hours is already in another row";
    if (!wholeIn(r.percent, 0, 100)) e.percent = "Enter a whole number from 0 to 100";
    if (Object.keys(e).length) rows[r.i] = e;
    else rules.push({ minHours: Number(r.minHours), percent: Number(r.percent) });
    if (wholeIn(r.minHours, 0, 720)) seen.add(Number(r.minHours));
  }
  if (Object.keys(rows).length) {
    errors.refundRows = rows;
    errors.refundRules = "Check the refund rows marked in red";
  } else if (!filled.length) errors.refundRules = "Add at least one refund row, with 0 hours";
  else if (filled.length > MAX_REFUND_RULES) errors.refundRules = `Use at most ${MAX_REFUND_RULES} refund rows`;
  else if (!rules.some((r) => r.minHours === 0)) {
    errors.refundRules = "Add a row for 0 hours: the refund for a cancellation shortly before boarding";
  }
  rules.sort((a, b) => b.minHours - a.minHours);

  return {
    errors,
    data: {
      phone,
      whatsapp,
      holdMinutes: Number(v.holdMinutes),
      bookingDaysAhead: Number(v.bookingDaysAhead),
      maxSeatsPerBooking: Number(v.maxSeatsPerBooking),
      gstRate: Number(v.gstRate),
      refundRules: rules,
    },
  };
}

export async function saveSettings(fd) {
  const values = readSettingsForm(fd);
  return guarded(values, "The settings were not saved", () => saveSettingsValues(values));
}

async function saveSettingsValues(values) {
  const { state, net } = await loadNetworkFresh();
  if (state !== "ready") return { values, error: NOT_READY };
  const { errors, data } = validateSettings(values);
  if (hasErrors(errors)) return { values, errors };
  const { error } = await db().from("settings").upsert({ id: 1, data: { ...net.settings, ...data } }, { onConflict: "id" });
  if (error) return { values, error: `The settings were not saved: ${error.message}` };
  return { ok: true };
}
