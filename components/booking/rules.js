// Passenger and contact rules, shared by the booking form (instant feedback) and the server action
// (the real check). Pure functions, safe on client and server.
import { pairPartner } from "@/lib/trips";

export const GENDERS = [
  { value: "M", label: "Male" },
  { value: "F", label: "Female" },
  { value: "O", label: "Other" },
];

/** Field ids, used for error keys, input ids and focus. */
export const fieldId = (seat, field) => `p-${seat}-${field}`;

/** "  ravi   patel " -> "ravi patel" */
export function cleanName(s) {
  return String(s ?? "").replace(/\s+/g, " ").trim();
}

/** Strips spaces, dashes and a leading +91 / 91 / 0. Returns the remaining digits as typed. */
export function normalizePhone(s) {
  let v = String(s ?? "").replace(/[\s\-().]/g, "");
  if (v.startsWith("+91")) v = v.slice(3);
  else if (/^91\d{10}$/.test(v)) v = v.slice(2);
  else if (/^0\d{10}$/.test(v)) v = v.slice(1);
  return v;
}

/** The berth's double partner is taken by a female passenger: only a female passenger may book it. */
export function isLadiesOnly(bus, seat, taken) {
  if (!bus) return false;
  const partner = pairPartner(bus, seat);
  return Boolean(partner && taken[partner] === "F");
}

/**
 * Checks passengers and contact details. `taken` is { seat: gender } for the journey and `bus` the trip's bus
 * (for the ladies-only rule; without a bus that rule is skipped).
 * Returns an errors object keyed by field id ("p-L4-name", "phone", "email"); empty when all is well.
 */
export function checkPassengers({ passengers, phone, email }, taken = {}, bus = null) {
  const errors = {};
  for (const p of passengers) {
    const name = cleanName(p.name);
    if (name.length < 2) errors[fieldId(p.seat, "name")] = "Write the passenger's name";
    else if (name.length > 60) errors[fieldId(p.seat, "name")] = "Write the name in 60 letters or fewer";

    const age = String(p.age ?? "").trim();
    const n = Number(age);
    if (!/^\d{1,3}$/.test(age) || n < 1 || n > 120) errors[fieldId(p.seat, "age")] = "Write the age in years, from 1 to 120";

    if (!["M", "F", "O"].includes(p.gender)) errors[fieldId(p.seat, "gender")] = "Choose the passenger's gender";
    else if (p.gender !== "F" && isLadiesOnly(bus, p.seat, taken)) {
      errors[fieldId(p.seat, "gender")] =
        `Berth ${p.seat} is for a female passenger only, because ${pairPartner(bus, p.seat)} is booked by a woman`;
    }
  }

  const ph = normalizePhone(phone);
  if (!ph) errors.phone = "Write a 10-digit mobile number";
  else if (!/^[6-9]\d{9}$/.test(ph)) errors.phone = "Write a 10-digit mobile number that starts with 6, 7, 8 or 9";

  const em = String(email ?? "").trim();
  if (em && (em.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))) {
    errors.email = "Write an email address like name@example.com, or leave it empty";
  }
  return errors;
}
