import "server-only";
// Read-only database queries for the admin panel. All money is counted by India-time day:
// revenue on the day a booking was paid, refunds on the day it was cancelled.
import { db } from "@/lib/db";
import { addDays } from "@/lib/trips";
import { datesBetween, istDate, istStartUTC, likeText, monthEnd, monthStart } from "./format";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request, so long lists are read in pages.

async function fetchAll(build) {
  const rows = [];
  // Steps by the rows actually returned, so a project with a lower "max rows" setting still reads everything.
  for (let from = 0; ; ) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    if (!data.length) return rows;
    rows.push(...data);
    from += data.length;
  }
}

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

function emptyDay(date) {
  return { date, bookings: 0, berths: 0, revenue: 0, refunds: 0, net: 0, expenses: 0, profit: 0 };
}

/**
 * Day-by-day money for India-time dates `from`..`to` (inclusive).
 * Returns { days: [{ date, bookings, berths, revenue, refunds, net, expenses, profit }],
 *           byService: { LD101: { revenue, refunds } }, expenses: [rows] }.
 */
export async function loadLedger(from, to) {
  const start = istStartUTC(from);
  const end = istStartUTC(addDays(to, 1));
  const [paid, cancelled, expenses] = await Promise.all([
    fetchAll(() =>
      db()
        .from("bookings")
        .select("id, service_code, amount, seats, paid_at")
        .in("status", ["confirmed", "cancelled"])
        .gte("paid_at", start)
        .lt("paid_at", end)
        .order("id"),
    ),
    fetchAll(() =>
      db()
        .from("bookings")
        .select("id, service_code, refund_amount, cancelled_at")
        .eq("status", "cancelled")
        .not("paid_at", "is", null)
        .gte("cancelled_at", start)
        .lt("cancelled_at", end)
        .order("id"),
    ),
    fetchAll(() =>
      db()
        .from("expenses")
        .select("id, spent_on, bus_code, category, amount, note, created_at")
        .gte("spent_on", from)
        .lte("spent_on", to)
        .order("spent_on")
        .order("id"),
    ),
  ]);

  const days = new Map(datesBetween(from, to).map((d) => [d, emptyDay(d)]));
  const byService = {};
  const svc = (code) => (byService[code] ??= { revenue: 0, refunds: 0 });

  for (const b of paid) {
    const day = days.get(istDate(b.paid_at));
    if (!day) continue;
    day.bookings += 1;
    day.berths += b.seats?.length ?? 0;
    day.revenue += b.amount;
    svc(b.service_code).revenue += b.amount;
  }
  for (const b of cancelled) {
    const day = days.get(istDate(b.cancelled_at));
    if (!day) continue;
    const r = b.refund_amount ?? 0;
    day.refunds += r;
    svc(b.service_code).refunds += r;
  }
  for (const e of expenses) {
    const day = days.get(e.spent_on);
    if (day) day.expenses += e.amount;
  }
  for (const d of days.values()) {
    d.net = d.revenue - d.refunds;
    d.profit = d.net - d.expenses;
  }
  return { days: [...days.values()], byService, expenses };
}

/** Totals of ledger days between `from` and `to` (inclusive). */
export function sumDays(days, from, to) {
  const t = emptyDay(null);
  for (const d of days) {
    if (d.date < from || d.date > to) continue;
    for (const k of ["bookings", "berths", "revenue", "refunds", "net", "expenses", "profit"]) t[k] += d[k];
  }
  return t;
}

/** Ledger for a whole month ("YYYY-MM"). */
export function loadMonthLedger(month) {
  return loadLedger(monthStart(month), monthEnd(month));
}

/**
 * Bookings that hold berths on trips leaving on `tripDate`: confirmed ones, plus pending ones
 * whose hold has not run out yet. Optionally for one service only.
 */
export async function loadTripBookings(tripDate, serviceCode = null) {
  const rows = await fetchAll(() => {
    let q = db()
      .from("bookings")
      .select("pnr, service_code, trip_date, from_stop, to_stop, seats, passengers, phone, amount, status, hold_until")
      .eq("trip_date", tripDate)
      .in("status", ["confirmed", "pending"]);
    if (serviceCode) q = q.eq("service_code", serviceCode);
    return q.order("created_at").order("pnr");
  });
  const now = Date.now();
  return rows.filter((b) => b.status === "confirmed" || (b.hold_until && new Date(b.hold_until).getTime() > now));
}

export async function latestBookings(limit = 10) {
  return check(
    await db()
      .from("bookings")
      .select("pnr, service_code, trip_date, from_stop, to_stop, seats, phone, amount, status, created_at")
      .order("created_at", { ascending: false })
      .limit(limit),
  );
}

// ---------- paged lists ----------

export const PER_PAGE = 25;

/**
 * One page of `table` rows: `apply(query)` adds the filters, `order(query)` the sort (end it on a unique column
 * so pages never overlap). A page past the end shows the last page.
 * Returns { rows, total, page, pageCount } or { error } (the caller decides what an error means).
 */
async function pageOf({ table, columns, apply, order, page }) {
  const at = (p) =>
    order(apply(db().from(table).select(columns, { count: "exact" }))).range((p - 1) * PER_PAGE, p * PER_PAGE - 1);
  let res = await at(page);
  // PostgREST answers 416 (PGRST103) for an offset past the last row: count the rows, then load the last page.
  if (page > 1 && (res.error?.code === "PGRST103" || (!res.error && !res.data.length))) {
    const head = await apply(db().from(table).select("id", { count: "exact", head: true }));
    if (head.error) return { error: head.error };
    page = Math.max(1, Math.ceil((head.count ?? 0) / PER_PAGE));
    res = await at(page);
  }
  if (res.error) return { error: res.error };
  const total = res.count ?? (page - 1) * PER_PAGE + res.data.length;
  return { rows: res.data, total, page, pageCount: Math.max(1, Math.ceil(total / PER_PAGE)) };
}

function missingColumn(error) {
  // 42703 = Postgres "column does not exist" (bookings.search before supabase/002_admin_network.sql is run)
  return error && (error.code === "42703" || /column .* does not exist/i.test(error.message ?? ""));
}

/** The search text as it is matched: lower case; a phone number is reduced to its 10 digits. */
export function bookingSearchTerm(q) {
  const t = String(q ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (/^\+?[\d][\d\s-]*$/.test(t)) {
    let d = t.replace(/\D/g, "");
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
    return d;
  }
  return t;
}

const BOOKING_SORTS = {
  booked: (q) => q.order("created_at", { ascending: false }).order("pnr"),
  "trip-desc": (q) => q.order("trip_date", { ascending: false }).order("created_at", { ascending: false }).order("pnr"),
  "trip-asc": (q) => q.order("trip_date").order("created_at").order("pnr"),
};
export const BOOKING_SORT_LABELS = {
  booked: "Newest booked first",
  "trip-desc": "Trip date, latest first",
  "trip-asc": "Trip date, earliest first",
};

/**
 * One page of bookings. Filters (all optional): from, to (trip dates), status, service, board, drop (stop codes),
 * q (PNR, phone, email or passenger name), sort (key of BOOKING_SORT_LABELS), page.
 * Returns { rows, total, page, pageCount, limitedSearch } — limitedSearch is true when the database has no
 * `search` column yet, so only PNR and phone were searched.
 */
export async function listBookings(f) {
  const filtered = (search) => (q) => {
    if (f.from) q = q.gte("trip_date", f.from);
    if (f.to) q = q.lte("trip_date", f.to);
    if (f.status) q = q.eq("status", f.status);
    if (f.service) q = q.eq("service_code", f.service);
    if (f.board) q = q.eq("from_stop", f.board);
    if (f.drop) q = q.eq("to_stop", f.drop);
    return search ? search(q) : q;
  };
  const list = (search) =>
    pageOf({
      table: "bookings",
      columns: "pnr, service_code, trip_date, from_stop, to_stop, seats, passengers, phone, amount, status, created_at",
      apply: filtered(search),
      order: BOOKING_SORTS[f.sort] ?? BOOKING_SORTS.booked,
      page: f.page ?? 1,
    });

  const term = bookingSearchTerm(f.q);
  let res = await list(term ? (q) => q.ilike("search", `%${likeText(term)}%`) : null);
  let limitedSearch = false;
  if (term && missingColumn(res.error)) {
    // Before the step-2 SQL: PNR and phone only. Only letters and digits reach .or(), where commas and brackets have meaning.
    limitedSearch = true;
    const pnr = term.replace(/[^a-z0-9]/g, "");
    const digits = term.replace(/\D/g, "");
    const parts = [];
    if (pnr) parts.push(`pnr.ilike.*${pnr}*`);
    if (digits.length >= 3) parts.push(`phone.ilike.*${digits}*`);
    if (!parts.length) return { rows: [], total: 0, page: 1, pageCount: 1, limitedSearch };
    res = await list((q) => q.or(parts.join(",")));
  }
  if (res.error) throw new Error(res.error.message);
  return { ...res, limitedSearch };
}

/** Filters for expenses: month ("YYYY-MM"), category, coach (bus code, "office" or ""), note (text in the note). */
function expenseFilters(f) {
  return (q) => {
    q = q.gte("spent_on", monthStart(f.month)).lte("spent_on", monthEnd(f.month));
    if (f.category) q = q.eq("category", f.category);
    if (f.coach === "office") q = q.is("bus_code", null);
    else if (f.coach) q = q.eq("bus_code", f.coach);
    if (f.note) q = q.ilike("note", `%${likeText(f.note)}%`);
    return q;
  };
}

/** One page of expenses (newest date first). Returns { rows, total, page, pageCount }. */
export async function listExpenses(f) {
  const res = await pageOf({
    table: "expenses",
    columns: "id, spent_on, bus_code, category, amount, note, created_at",
    apply: expenseFilters(f),
    order: (q) => q.order("spent_on", { ascending: false }).order("id", { ascending: false }),
    page: f.page ?? 1,
  });
  if (res.error) throw new Error(res.error.message);
  return res;
}

/** Every expense that matches the filters (all pages), for totals: [{ bus_code, category, amount }]. */
export async function expenseRows(f) {
  const apply = expenseFilters(f);
  return fetchAll(() => apply(db().from("expenses").select("id, bus_code, category, amount")).order("id"));
}
