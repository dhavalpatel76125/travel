"use server";

import { isDbConfigured, confirmPayment } from "@/lib/db";
import { normalizePnr } from "@/components/ticket/booking-utils";

/**
 * Test-mode UPI payment: marks the pending booking as paid.
 * Returns 'confirmed' | 'expired' | 'cancelled' | 'not_found' | 'error'.
 */
export async function confirmPaymentAction(rawPnr) {
  const pnr = normalizePnr(rawPnr);
  if (!pnr) return "not_found";
  if (!isDbConfigured()) return "error";
  try {
    const result = await confirmPayment(pnr);
    return ["confirmed", "expired", "cancelled", "not_found"].includes(result) ? result : "error";
  } catch (err) {
    console.error("confirmPayment failed", err);
    return "error";
  }
}
