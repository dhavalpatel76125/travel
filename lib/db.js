// Server-only database access. Uses the Supabase SECRET key, so never import this in a client component.
import "server-only";
import { createClient } from "@supabase/supabase-js";

let client = null;

export function isDbConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

/** The Supabase client (secret key, bypasses RLS). Throws a clear error if env vars are missing. */
export function db() {
  if (!isDbConfigured()) {
    throw new Error("Database not configured: set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (see README).");
  }
  if (!client) {
    client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Berths taken on a trip for the part of the route [segFrom, segTo). Returns [{ seat, gender }],
 * one entry per berth (a berth sold on two parts of the route appears once; gender "F" wins).
 */
export async function getTakenSeats(serviceCode, tripDate, segFrom, segTo) {
  const rows = check(
    await db().rpc("taken_seats", { p_service: serviceCode, p_date: tripDate, p_seg_from: segFrom, p_seg_to: segTo }),
  );
  const bySeat = new Map();
  for (const r of rows ?? []) {
    const prev = bySeat.get(r.seat);
    if (!prev || r.gender === "F") bySeat.set(r.seat, { seat: r.seat, gender: r.gender });
  }
  return [...bySeat.values()];
}

/**
 * Creates a pending booking that holds the berths for HOLD_MINUTES. Returns the PNR.
 * Throws Error("SEAT_TAKEN") if someone else holds one of the berths.
 * Caller MUST validate everything first (service, stops, seats, passengers) and compute the amount on the server.
 */
export async function createBooking(b) {
  const { data, error } = await db().rpc("create_booking", {
    p_service: b.serviceCode,
    p_date: b.tripDate,
    p_from: b.from,
    p_to: b.to,
    p_seg_from: b.segment[0],
    p_seg_to: b.segment[1],
    p_seats: b.passengers.map((p) => p.seat),
    p_genders: b.passengers.map((p) => p.gender),
    p_passengers: b.passengers,
    p_phone: b.phone,
    p_email: b.email ?? "",
    p_amount: b.amount,
    p_hold_minutes: b.holdMinutes,
  });
  if (error) {
    if (error.message?.includes("SEAT_TAKEN")) throw new Error("SEAT_TAKEN");
    throw new Error(error.message);
  }
  return data;
}

/** Full booking row by PNR (case-insensitive), or null. */
export async function getBooking(pnr) {
  if (!pnr) return null;
  return check(await db().from("bookings").select("*").eq("pnr", String(pnr).toUpperCase()).maybeSingle());
}

/** Marks a pending booking paid. Returns 'confirmed' | 'expired' | 'cancelled' | 'not_found'. */
export async function confirmPayment(pnr) {
  return check(await db().rpc("confirm_payment", { p_pnr: String(pnr).toUpperCase() }));
}

/** Cancels a booking and frees its berths. Returns 'cancelled' | 'not_cancellable'. */
export async function cancelBooking(pnr, refundAmount) {
  return check(await db().rpc("cancel_booking", { p_pnr: String(pnr).toUpperCase(), p_refund: refundAmount }));
}
