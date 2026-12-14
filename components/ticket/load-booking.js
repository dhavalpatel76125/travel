// Server-only loaders for the pages after booking: never throw, so pages can show a clear message instead of crashing.
import "server-only";
import { isDbConfigured, getBooking } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import { buildNetwork, contact } from "@/lib/trips";

/** Returns { booking } (booking may be null) or { error: "not_configured" | "db" }. */
export async function loadBooking(pnr) {
  if (!isDbConfigured()) return { error: "not_configured" };
  try {
    return { booking: await getBooking(pnr) };
  } catch (err) {
    console.error("getBooking failed", err);
    return { error: "db" };
  }
}

/** The live network for this request, or null when it cannot be loaded. */
export async function loadNetwork() {
  try {
    return await getNetwork();
  } catch (err) {
    console.error("getNetwork failed", err);
    return null;
  }
}

/** Phone and WhatsApp from the live settings, or from the defaults when the network cannot be loaded. */
export async function loadContact() {
  return contact((await loadNetwork()) ?? buildNetwork());
}

/** The booking and the live network together: { booking, net } (booking may be null) or { error }. */
export async function loadBookingAndNetwork(pnr) {
  const [found, net] = await Promise.all([loadBooking(pnr), loadNetwork()]);
  if (found.error) return { error: found.error };
  if (!net) return { error: "db" };
  return { booking: found.booking, net };
}
