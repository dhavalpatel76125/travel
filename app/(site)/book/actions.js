"use server";

import { redirect } from "next/navigation";
import { getNetwork } from "@/lib/network";
import { createBooking, getTakenSeats, isDbConfigured } from "@/lib/db";
import { berthFare, contact, getService, isBlocked, isSeat, journey, serviceBus } from "@/lib/trips";
import { checkTrip, servesJourney, takenMap, validFare } from "@/components/booking/trip-params";
import { checkPassengers, cleanName, normalizePhone } from "@/components/booking/rules";

const str = (v) => (typeof v === "string" ? v.trim() : "");

function listSeats(seats) {
  if (seats.length === 1) return seats[0];
  return `${seats.slice(0, -1).join(", ")} and ${seats[seats.length - 1]}`;
}

function takenMessage(seats) {
  return seats.length === 1
    ? `Berth ${seats[0]} was just booked by someone else. Choose another berth.`
    : `Berths ${listSeats(seats)} were just booked by someone else. Choose other berths.`;
}

/** passenger[0][seat], passenger[0][name] ... -> [{ seat, name, age, gender }] in index order. */
function readPassengers(formData) {
  const byIndex = new Map();
  for (const [key, value] of formData.entries()) {
    const m = /^passenger\[(\d{1,2})\]\[(seat|name|age|gender)\]$/.exec(key);
    if (!m || typeof value !== "string") continue;
    const i = Number(m[1]);
    if (!byIndex.has(i)) byIndex.set(i, {});
    byIndex.get(i)[m[2]] = value.trim();
  }
  return [...byIndex.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, p]) => ({ seat: p.seat ?? "", name: p.name ?? "", age: p.age ?? "", gender: p.gender ?? "" }));
}

/**
 * Creates a pending booking that holds the chosen berths, then sends the passenger to payment.
 * Everything from the browser is checked again here against a fresh copy of the network;
 * the price of each berth and the total are computed here.
 * Returns { message, errors?, taken? } when it cannot book.
 */
export async function bookBerths(prevState, formData) {
  const net = await getNetwork();
  const { phone: helpPhone } = contact(net);
  const { maxSeatsPerBooking, holdMinutes } = net.settings;

  const code = str(formData.get("service")).toUpperCase();
  const trip = checkTrip(net, { from: str(formData.get("from")), to: str(formData.get("to")), date: str(formData.get("date")) });
  const service = getService(net, code);
  const bus = service ? serviceBus(net, service) : null;
  if (!trip.ok || !service?.active || !bus?.active || !servesJourney(net, code, trip.from, trip.to)) {
    return { message: "This journey can no longer be booked. Go back and search again." };
  }

  const j = journey(net, service, trip.from, trip.to, trip.date);
  if (!j.runs) return { message: `${code} does not run on this date. Go back and choose another bus.` };
  if (j.departAt.getTime() <= Date.now()) {
    return { message: "This bus has already left. Go back and choose another bus." };
  }
  if (!validFare(j.fare)) return { message: `There is no fare for this journey. To book, call ${helpPhone}.` };

  const passengers = readPassengers(formData);
  if (passengers.length === 0) return { message: "Choose at least one berth on the map." };
  if (passengers.length > maxSeatsPerBooking) {
    return { message: `You can book up to ${maxSeatsPerBooking} berths in one booking.` };
  }
  const seats = passengers.map((p) => p.seat);
  if (seats.some((s) => !isSeat(bus, s) || isBlocked(bus, s)) || new Set(seats).size !== seats.length) {
    return { message: "The berth list is not valid. Reload the page and choose your berths again." };
  }

  const phone = normalizePhone(formData.get("phone"));
  const email = str(formData.get("email")).toLowerCase();
  const contactDetails = { passengers, phone, email };

  let errors = checkPassengers(contactDetails, {}, bus);
  if (Object.keys(errors).length) {
    return { message: "Some details need fixing. See the messages under the fields.", errors };
  }

  if (!isDbConfigured()) {
    return { message: `Online booking opens once the booking database is connected. To book now, call ${helpPhone}.` };
  }

  // Fresh availability: someone may have booked since the map last refreshed.
  let taken;
  try {
    taken = await getTakenSeats(code, j.tripDate, j.segment[0], j.segment[1]);
  } catch (err) {
    console.error("bookBerths: getTakenSeats failed", err);
    return { message: `Could not check the berths right now. Try again in a minute, or call ${helpPhone}.` };
  }
  const takenBy = takenMap(taken);
  const gone = seats.filter((s) => s in takenBy);
  if (gone.length) return { message: takenMessage(gone), taken };

  // Ladies-only rule, checked against the fresh list.
  errors = checkPassengers(contactDetails, takenBy, bus);
  if (Object.keys(errors).length) {
    return { message: "Some details need fixing. See the messages under the fields.", errors, taken };
  }

  let pnr;
  try {
    pnr = await createBooking({
      serviceCode: code,
      tripDate: j.tripDate,
      from: trip.from,
      to: trip.to,
      segment: j.segment,
      passengers: passengers.map((p) => ({ seat: p.seat, name: cleanName(p.name), age: Number(p.age), gender: p.gender })),
      phone,
      email,
      amount: seats.reduce((sum, seat) => sum + berthFare(bus, j.fare, seat), 0),
      holdMinutes,
    });
  } catch (err) {
    if (err?.message === "SEAT_TAKEN") {
      let fresh = null;
      try {
        fresh = await getTakenSeats(code, j.tripDate, j.segment[0], j.segment[1]);
      } catch {
        // keep the client's map; its next refresh will catch up
      }
      const lost = fresh ? seats.filter((s) => s in takenMap(fresh)) : [];
      return {
        message: lost.length
          ? takenMessage(lost)
          : "One of your berths was just booked by someone else. Check the map and try again.",
        ...(fresh ? { taken: fresh } : {}),
      };
    }
    console.error("bookBerths: createBooking failed", err);
    return { message: `Could not hold the berths. Try again in a minute, or call ${helpPhone}.` };
  }

  if (!pnr) return { message: `Could not hold the berths. Try again in a minute, or call ${helpPhone}.` };
  redirect(`/pay/${encodeURIComponent(pnr)}`);
}
