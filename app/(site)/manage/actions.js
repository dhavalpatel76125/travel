"use server";

import { isDbConfigured, getBooking, cancelBooking } from "@/lib/db";
import { buildNetwork, contact, formatINR, refundFor } from "@/lib/trips";
import { loadNetwork } from "@/components/ticket/load-booking";
import {
  bookingSummary,
  bookingTrip,
  expiredText,
  istDateTime,
  noRefundText,
  normalizePhone,
  normalizePnr,
} from "@/components/ticket/booking-utils";

const NO_MATCH = "No booking matches this PNR and mobile number.";
const BUS_LEFT = "The bus has left your boarding point, so this booking can no longer be cancelled.";
const dbDown = (phone) => `Bookings cannot be loaded right now. Try again in a few minutes, or call ${phone}.`;
const dbMissing = (phone) => `${dbDown(phone)} (Database not connected: set SUPABASE_URL and SUPABASE_SECRET_KEY.)`;

function readForm(formData) {
  const rawPnr = String(formData.get("pnr") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const pnr = normalizePnr(rawPnr);
  const phone = normalizePhone(rawPhone);
  const errors = {};
  if (!rawPnr) errors.pnr = "Enter the PNR from your ticket, for example LD3F9A1C.";
  else if (!pnr) errors.pnr = "Enter the PNR using letters and numbers only, for example LD3F9A1C.";
  if (!rawPhone) errors.phone = "Enter the mobile number you used when booking.";
  else if (phone.length !== 10) errors.phone = "Enter the mobile number as 10 digits, for example 98765 43210.";
  return { pnr, phone, values: { pnr: rawPnr, phone: rawPhone }, errors };
}

/**
 * The booking, only if it exists AND belongs to this phone number (one error for both cases),
 * with a fresh copy of the live network. Returns { booking, net } or { error }.
 */
async function findOwned(pnr, phone) {
  const net = await loadNetwork();
  const support = contact(net ?? buildNetwork()).phone;
  if (!isDbConfigured()) return { error: dbMissing(support) };
  if (!net) return { error: dbDown(support) };
  let booking;
  try {
    booking = await getBooking(pnr);
  } catch (err) {
    console.error("getBooking failed", err);
    return { error: dbDown(support) };
  }
  if (!booking || normalizePhone(booking.phone) !== phone) return { error: NO_MATCH };
  return { booking, net };
}

function effectiveStatus(b) {
  if (b.status === "pending" && b.hold_until && Date.parse(b.hold_until) <= Date.now()) return "expired";
  return b.status;
}

/**
 * Refund if the booking is cancelled now. When the service's timetable has changed (no boarding time),
 * the refund falls back to 0% and the customer is asked to call.
 */
function refundNow(net, b, trip) {
  if (!trip.timed) {
    return {
      percent: 0,
      amount: 0,
      note: `The timetable of this service has changed since you booked, so the refund cannot be worked out online and cancelling here gives no refund. Call or WhatsApp ${contact(net).phone} before you cancel.`,
    };
  }
  const r = refundFor(net, b);
  return { ...r, note: r.percent > 0 ? "" : noRefundText(net.settings.refundRules, r.hoursLeft) };
}

/** What the manage screen needs: no phone, no email. */
function toView(net, b) {
  const trip = bookingTrip(net, b);
  const summary = bookingSummary(net, b, trip);
  const status = effectiveStatus(b);
  const canCancel = status === "confirmed" && trip.upcoming;
  const refund = canCancel ? refundNow(net, b, trip) : null;
  return {
    status,
    summary: { ...summary, status },
    canCancel,
    refund: refund
      ? {
          percent: refund.percent,
          amountLabel: formatINR(refund.amount),
          paidLabel: formatINR(b.amount),
          note: refund.note,
        }
      : null,
    expiredText: expiredText(net.settings.holdMinutes),
    cancelledLabel: b.cancelled_at ? istDateTime(b.cancelled_at) : "",
    refundAmountLabel: formatINR(Number(b.refund_amount ?? 0)),
    refundAmount: Number(b.refund_amount ?? 0),
  };
}

export async function findBookingAction(_prev, formData) {
  const { pnr, phone, values, errors } = readForm(formData);
  if (errors.pnr || errors.phone) return { status: "invalid", errors, values };

  const found = await findOwned(pnr, phone);
  if (found.error) return { status: "error", message: found.error, values };

  return {
    status: "found",
    values: { pnr, phone: values.phone },
    pnr,
    phone,
    view: toView(found.net, found.booking),
    key: `${pnr}-${Date.now()}`,
  };
}

export async function cancelBookingAction(_prev, formData) {
  const { pnr, phone, errors } = readForm(formData);
  if (errors.pnr || errors.phone) return { status: "error", message: NO_MATCH };

  // A fresh network: the refund is worked out again here from the live rules, never taken from the form.
  const found = await findOwned(pnr, phone);
  if (found.error) return { status: "error", message: found.error };
  const { booking: b, net } = found;

  if (b.status === "cancelled") return { status: "error", message: "This booking is already cancelled." };
  if (b.status !== "confirmed") return { status: "error", message: "Only a paid booking can be cancelled." };

  const trip = bookingTrip(net, b);
  if (!trip.upcoming) return { status: "error", message: BUS_LEFT };

  const refund = refundNow(net, b, trip);
  let result;
  try {
    result = await cancelBooking(pnr, refund.amount);
  } catch (err) {
    console.error("cancelBooking failed", err);
    return {
      status: "error",
      message: `The booking was not cancelled. Try again, or call ${contact(net).phone}.`,
    };
  }
  if (result !== "cancelled") {
    return { status: "error", message: "This booking can no longer be cancelled." };
  }
  return { status: "cancelled", refundAmount: refund.amount, refundLabel: formatINR(refund.amount) };
}
