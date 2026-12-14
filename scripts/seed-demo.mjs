// Demo data for the L D Tours & Travels admin: bookings on every trip from 45 days ago to 5 days ahead
// (India time), and the daily running costs of the coaches.
//
//   npm run seed                 add demo data
//   npm run seed -- --reset      delete ALL bookings and expenses first, then add demo data
//   npm run seed -- --dry-run    plan only and print the summary; writes nothing
//
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY (read from .env.local by `npm run seed`).
// The network (stops, coaches, timings, fares, settings) is read from the database tables made by
// supabase/002_admin_network.sql; without them (or without a connection, in a dry run) the built-in default is used.
// It follows the network: each coach's layout, blocked berths (never sold), lower-deck extra fares,
// the weekdays each timing runs, and only stop pairs that have a fare.
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_NETWORK } from "../lib/config.js";
import {
  addDays,
  berthFare,
  buildNetwork,
  busDecks,
  deckRows,
  fareFor,
  pairPartner,
  refundFor,
  runsOn,
  sellableSeats,
  serviceBus,
  stopInstant,
  stopName,
  todayIST,
} from "../lib/trips.js";

const args = new Set(process.argv.slice(2));
const RESET = args.has("--reset");
const DRY = args.has("--dry-run");
const CONCURRENCY = 8;
const DAYS_BACK = 45;
const DAYS_AHEAD = 5;

// ---------- random helpers ----------

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
function weighted(options) {
  const total = options.reduce((n, [, w]) => n + w, 0);
  let r = Math.random() * total;
  for (const [value, w] of options) if ((r -= w) < 0) return value;
  return options[options.length - 1][0];
}
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const inr = (n) => "₹" + new Intl.NumberFormat("en-IN").format(Math.round(n));
const num = (n) => new Intl.NumberFormat("en-IN").format(n);
const HOUR = 3600000;
const MIN = 60000;

// ---------- people ----------

const MALE = [
  "Rahul", "Amit", "Nirav", "Hardik", "Jignesh", "Bhavesh", "Ketan", "Mehul", "Paresh", "Chirag", "Dhaval", "Kalpesh",
  "Hitesh", "Sagar", "Vipul", "Jay", "Parth", "Harsh", "Darshan", "Mihir", "Rakesh", "Dilip", "Rajesh", "Pankaj",
  "Nikhil", "Yash", "Kishan", "Ravi", "Manish", "Jayesh", "Sanjay", "Ashok", "Vishal", "Kunal", "Tushar", "Bharat",
];
const FEMALE = [
  "Priya", "Nisha", "Komal", "Hetal", "Krupa", "Bhavna", "Jinal", "Dhara", "Pooja", "Riddhi", "Khushbu", "Mansi",
  "Heena", "Payal", "Falguni", "Kinjal", "Avni", "Janvi", "Shital", "Rupal", "Neha", "Divya", "Urvi", "Jagruti",
  "Mittal", "Hiral", "Daxa", "Sonal", "Asha", "Meena",
];
const BOYS = ["Aarav", "Vihaan", "Dev", "Krish", "Om", "Het", "Dhruv", "Jeet", "Vivaan", "Rudra"];
const GIRLS = ["Diya", "Riya", "Kavya", "Aashvi", "Hency", "Prisha", "Khushi", "Mahi", "Jiya", "Nidhi"];
const SURNAMES = [
  "Patel", "Shah", "Mehta", "Desai", "Joshi", "Vyas", "Parmar", "Solanki", "Chauhan", "Trivedi", "Pandya", "Bhatt",
  "Rathod", "Makwana", "Thakkar", "Dave", "Raval", "Jadeja", "Gohil", "Vaghela", "Kothari", "Modi", "Gajjar",
  "Panchal", "Prajapati", "Sheth", "Upadhyay", "Kanani", "Bhalodia", "Ladani",
];

function person(gender, surname, age, child = false) {
  const first = child ? pick(gender === "F" ? GIRLS : BOYS) : pick(gender === "F" ? FEMALE : MALE);
  return { name: `${first} ${surname}`, age, gender };
}

function makeParty(size) {
  const surname = pick(SURNAMES);
  if (size === 1) return [person(chance(0.68) ? "M" : "F", surname, randInt(19, 66))];
  if (size === 2) {
    const kind = weighted([["couple", 55], ["friends", 30], ["parent", 15]]);
    if (kind === "couple") {
      const age = randInt(23, 62);
      return [person("M", surname, age), person("F", surname, Math.max(20, age - randInt(0, 5)))];
    }
    if (kind === "friends") {
      const g = chance(0.75) ? "M" : "F";
      return [person(g, surname, randInt(19, 34)), person(g, pick(SURNAMES), randInt(19, 34))];
    }
    const age = randInt(34, 56);
    const g = chance(0.5) ? "M" : "F";
    return [person(g, surname, age), person(chance(0.5) ? "M" : "F", surname, randInt(6, 17), true)];
  }
  // A family: two adults, then children or a grandparent.
  const age = randInt(30, 52);
  const party = [person("M", surname, age), person("F", surname, Math.max(24, age - randInt(0, 5)))];
  while (party.length < size) {
    if (chance(0.25)) party.push(person(chance(0.5) ? "M" : "F", surname, randInt(60, 74)));
    else {
      const g = chance(0.5) ? "M" : "F";
      party.push(person(g, surname, randInt(4, 17), true));
    }
  }
  return party;
}

const phone = () => "9" + String(randInt(0, 999999999)).padStart(9, "0");

// ---------- berths ----------

/** Sellable berths of a coach (blocked ones left out) and its doubles whose both berths can be sold. */
const seatPlans = new Map();
function seatPlan(bus) {
  if (!seatPlans.has(bus.code)) {
    const seats = sellableSeats(bus);
    const sellable = new Set(seats);
    const doubles = busDecks(bus)
      .flatMap((d) => deckRows(bus, d.id).flatMap((r) => [r.left, r.right]))
      .filter((side) => side.length === 2 && side.every((s) => sellable.has(s)));
    seatPlans.set(bus.code, { seats, doubles });
  }
  return seatPlans.get(bus.code);
}

/** taken: Map seat -> [{ a, b, gender }] for one trip. */
function overlaps(taken, seat, a, b) {
  return (taken.get(seat) ?? []).filter((x) => x.a < b && a < x.b);
}

/** Free berths for [a, b) for this party, respecting the ladies rule on double berths. Null if they don't fit. */
function chooseSeats(bus, taken, a, b, party) {
  const plan = seatPlan(bus);
  const free = plan.seats.filter((s) => overlaps(taken, s, a, b).length === 0);
  if (free.length < party.length) return null;
  const used = new Set();
  const seats = [];
  const fits = (seat, gender) => {
    const partner = pairPartner(bus, seat);
    if (!partner || used.has(partner)) return true;
    return overlaps(taken, partner, a, b).every((x) => (x.gender === "F") === (gender === "F"));
  };

  let i = 0;
  if (party.length >= 2) {
    const pairs = shuffle(plan.doubles.filter(([x, y]) => free.includes(x) && free.includes(y)));
    while (party.length - i >= 2 && pairs.length && (i === 0 || chance(0.8))) {
      const [x, y] = pairs.pop();
      seats.push(x, y);
      used.add(x).add(y);
      i += 2;
    }
  }
  while (i < party.length) {
    const g = party[i].gender;
    let options = free.filter((s) => !used.has(s) && fits(s, g));
    if (!options.length) return null;
    const singles = options.filter((s) => !pairPartner(bus, s));
    if (singles.length && chance(0.6)) options = singles;
    const s = pick(options);
    seats.push(s);
    used.add(s);
    i += 1;
  }
  return seats;
}

// ---------- plan ----------

const today = todayIST();
const now = new Date();
const START = addDays(today, -DAYS_BACK);
const END = addDays(today, DAYS_AHEAD);

function istStamp(d) {
  // "YYMMDDHHMMSS" in India time, like the payment reference made by confirm_payment().
  return new Date(d.getTime() + 330 * MIN).toISOString().replace(/\D/g, "").slice(2, 14);
}

function bookingTimes(departAt, minAgeMs) {
  // Most people book 1 to 10 days ahead, more of them close to the date.
  let created = new Date(departAt.getTime() - (24 + 216 * Math.random() ** 2) * HOUR - randInt(0, 59) * MIN);
  if (created.getTime() > now.getTime() - minAgeMs) {
    created = new Date(now.getTime() - minAgeMs - rand(0, 72) * HOUR);
  }
  const paid = new Date(created.getTime() + 2 * MIN + randInt(0, 50) * 1000);
  return { created, paid };
}

function occupancyFor(date, departAt) {
  const dow = new Date(date + "T00:00:00Z").getUTCDay(); // 0 Sunday
  const weekend = dow === 0 || dow === 5 || dow === 6;
  let occ = weekend ? rand(0.68, 0.9) : rand(0.45, 0.76);
  const daysAhead = (departAt - now) / (24 * HOUR);
  if (daysAhead > 0.5) occ *= Math.max(0.25, 1 - daysAhead * 0.15); // later trips are still selling
  return occ;
}

/** Parts of the route [a, b) that have a fare: the whole route (if it has one) and the partial ones. */
function segmentsOf(net, service) {
  const stops = service.stops;
  const last = stops.length - 1;
  let full = null;
  const partials = [];
  for (let a = 0; a < last; a++) {
    for (let b = a + 1; b <= last; b++) {
      if (fareFor(net, stops[a].stop, stops[b].stop) == null) continue; // no fare for this pair: never sold
      if (a === 0 && b === last) full = [0, last];
      else partials.push([[a, b], a === 0 || b === last ? 2 : 1]); // partials from the start or to the end are commoner
    }
  }
  return { full, partials };
}

function planTrip(net, service, date) {
  const bus = serviceBus(net, service);
  const stops = service.stops;
  const last = stops.length - 1;
  const { full, partials } = segmentsOf(net, service);
  if (!bus || (!full && !partials.length)) return { planned: [], abandoned: [] };
  const segment = () => (full && (!partials.length || chance(0.7)) ? full : weighted(partials));
  const maxSeats = Number(net.settings.maxSeatsPerBooking) || 6;

  const departAt = stopInstant(service, date, stops[0].stop);
  const departed = departAt < now;
  const capacity = seatPlan(bus).seats.length * last; // berth x part-of-route slots
  const target = Math.round(occupancyFor(date, departAt) * capacity);
  const taken = new Map();
  const planned = [];
  let filled = 0;

  const makeBooking = (a, b, party, seats, fate) => {
    const from = stops[a].stop;
    const to = stops[b].stop;
    const boardAt = stopInstant(service, date, from);
    const { created, paid } = bookingTimes(departAt, fate === "expired" ? 20 * MIN : 5 * MIN);
    const base = fareFor(net, from, to);
    const amount = seats.reduce((n, s) => n + berthFare(bus, base, s), 0); // a lower berth adds the coach's lower-deck extra
    const bk = {
      service: service.code,
      date,
      from,
      to,
      seg: [a, b],
      passengers: party.map((p, i) => ({ seat: seats[i], name: p.name, age: p.age, gender: p.gender })),
      phone: phone(),
      amount,
      fate,
      created,
      paid,
    };
    if (fate === "cancelled") {
      const cancelled = new Date(paid.getTime() + Math.random() * Math.max(boardAt - paid, MIN));
      bk.cancelled = cancelled < now ? cancelled : new Date(now.getTime() - MIN);
      bk.refund = refundFor(net, { service_code: service.code, trip_date: date, from_stop: from, amount }, bk.cancelled).amount;
    }
    return bk;
  };

  for (let attempts = 0; filled < target && attempts < 500; attempts++) {
    const [a, b] = segment();
    const size = Math.min(weighted([[1, 45], [2, 35], [3, 12], [4, 8]]), maxSeats);
    const party = makeParty(size);
    const seats = chooseSeats(bus, taken, a, b, party);
    if (!seats) continue;
    seats.forEach((s, i) => (taken.get(s) ?? taken.set(s, []).get(s)).push({ a, b, gender: party[i].gender }));
    filled += size * (b - a);
    planned.push(makeBooking(a, b, party, seats, departed && chance(0.04) ? "cancelled" : "confirmed"));
  }

  // Now and then someone holds berths and never pays: an expired booking on berths that stay free.
  const abandoned = [];
  if (chance(0.35)) {
    const [a, b] = segment();
    const party = makeParty(Math.min(chance(0.7) ? 1 : 2, maxSeats));
    const seats = chooseSeats(bus, taken, a, b, party);
    if (seats) abandoned.push(makeBooking(a, b, party, seats, "expired"));
  }
  return { planned, abandoned };
}

function planExpenses(net, existingDates) {
  const rows = [];
  const add = (spent_on, bus_code, category, amount, note) => {
    if (!existingDates.has(spent_on)) rows.push({ spent_on, bus_code, category, amount, note });
  };
  const monthName = (date, back) => {
    const [y, m] = date.split("-").map(Number);
    return new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1 - back, 1)));
  };
  const JOBS = [
    "Tyre change, rear axle", "AC gas refill and service", "Brake pads replaced", "Engine oil and filters",
    "Suspension check", "Wiper blades and lights", "Battery replaced", "Clutch plate work", "Curtains and berth covers",
    "Wheel alignment and balancing",
  ];

  // Active coaches; running costs (diesel, toll, cleaning) only on days one of their timings runs.
  const buses = net.buses.filter((b) => b.active);
  const timingsOf = (bus) => net.services.filter((s) => s.active && s.bus_code === bus.code);
  const tollNote = (bus) => {
    const s = timingsOf(bus)[0];
    if (!s) return "Highway tolls";
    return `${stopName(net, s.stops[0].stop)} to ${stopName(net, s.stops[s.stops.length - 1].stop)} and back`;
  };

  for (let d = START; d <= today; d = addDays(d, 1)) {
    const dom = Number(d.slice(8));
    for (const bus of buses) {
      if (timingsOf(bus).some((s) => runsOn(s, d))) {
        const diesel = randInt(26000, 30000);
        add(d, bus.code, "Diesel", diesel, `${Math.round(diesel / 90.6)} litres`);
        add(d, bus.code, "Toll", randInt(5000, 6000), tollNote(bus));
        add(d, bus.code, "Cleaning", randInt(40, 60) * 10, "Wash and berth linen");
      }
      if (dom === 1) {
        add(d, bus.code, "Driver salary", 28000, `Driver 1, ${monthName(d, 1)}`);
        add(d, bus.code, "Driver salary", 28000, `Driver 2, ${monthName(d, 1)}`);
      }
      if (dom === 10) add(d, bus.code, "Permit and tax", 15000, "Tourist permit and road tax");
    }
    if (dom === 5) add(d, null, "Other", 12000, "Office rent");
  }

  // Maintenance: 2 or 3 jobs a month per coach, fewer for the part of a month inside the range.
  const months = new Set();
  for (let d = START; d <= today; d = addDays(d, 1)) months.add(d.slice(0, 7));
  for (const m of months) {
    const days = [];
    for (let d = START; d <= today; d = addDays(d, 1)) if (d.startsWith(m)) days.push(d);
    const [y, mo] = m.split("-").map(Number);
    const share = days.length / new Date(Date.UTC(y, mo, 0)).getUTCDate();
    for (const bus of buses) {
      const jobs = Math.round(randInt(2, 3) * share);
      for (let j = 0; j < jobs; j++) add(pick(days), bus.code, "Maintenance", randInt(30, 180) * 100 + randInt(0, 99), pick(JOBS));
    }
  }
  return rows;
}

// ---------- database ----------

async function pool(items, limit, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        await fn(items[i], i);
      }
    }),
  );
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

/** The live network from the database tables, or the built-in default when they are missing or there is no connection. */
async function loadNetwork(sb) {
  if (!sb) return { net: buildNetwork(DEFAULT_NETWORK, "defaults"), note: "built-in default (no database connection)" };
  const [stops, buses, services, fares, settings] = await Promise.all([
    sb.from("stops").select("code,name,lat,lng,sort,active"),
    sb.from("buses").select("code,name,model,reg_no,layout,lower_rows,upper_rows,blocked,lower_extra,active"),
    sb.from("services").select("code,bus_code,shift,stops,days,active"),
    sb.from("fares").select("from_stop,to_stop,amount"),
    sb.from("settings").select("data").eq("id", 1).maybeSingle(),
  ]);
  const results = [stops, buses, services, fares, settings];
  const missing = (e) => e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache/i.test(e.message ?? ""));
  if (results.some((r) => missing(r.error))) {
    return { net: buildNetwork(DEFAULT_NETWORK, "defaults"), note: "built-in default (run supabase/002_admin_network.sql to use your own)" };
  }
  const failed = results.find((r) => r.error);
  if (failed) fail(`Could not read the network: ${failed.error.message}`);
  const net = buildNetwork(
    { stops: stops.data, buses: buses.data, services: services.data, fares: fares.data, settings: settings.data?.data },
    "db",
  );
  return { net, note: "from the database" };
}

async function main() {
  const t0 = Date.now();
  let sb = null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  else if (!DRY) {
    fail(
      "SUPABASE_URL and SUPABASE_SECRET_KEY are not set.\n" +
        "Copy .env.example to .env.local, fill in both values, then run: npm run seed",
    );
  }
  const { net, note } = await loadNetwork(sb); // a dry run only reads
  if (!DRY) {
    const probe = await sb.from("bookings").select("id", { count: "exact", head: true });
    if (probe.error) {
      fail(`Could not read the bookings table: ${probe.error.message}\nRun supabase/schema.sql in the Supabase SQL editor first.`);
    }
    if (RESET) {
      console.log("Deleting all bookings and expenses ...");
      const b = await sb.from("bookings").delete().not("id", "is", null);
      if (b.error) fail(`Could not delete bookings: ${b.error.message}`);
      const e = await sb.from("expenses").delete().gte("id", 0);
      if (e.error) fail(`Could not delete expenses: ${e.error.message}`);
    } else if (probe.count) {
      console.log(`The database already has ${num(probe.count)} bookings. Adding more; berths already taken are skipped.`);
      console.log("To start clean, run: npm run seed -- --reset\n");
    }
  }

  // Plan every trip first (berths are chosen locally, so planned bookings never clash with each other).
  // Active timings on an active coach, on the weekdays they run.
  const running = net.services.filter((s) => s.active && serviceBus(net, s)?.active);
  const trips = [];
  for (let d = START; d <= END; d = addDays(d, 1)) {
    for (const s of running) if (runsOn(s, d)) trips.push(planTrip(net, s, d));
  }
  const bookings = trips.flatMap((t) => t.planned);
  const abandoned = trips.flatMap((t) => t.abandoned);

  let existingDates = new Set();
  if (!DRY && !RESET) {
    const { data, error } = await sb.from("expenses").select("spent_on").gte("spent_on", START).lte("spent_on", today).limit(5000);
    if (error) fail(`Could not read expenses: ${error.message}`);
    existingDates = new Set(data.map((r) => r.spent_on));
    if (existingDates.size) console.log(`Expenses already exist on ${existingDates.size} days; those days are left as they are.`);
  }
  const expenses = planExpenses(net, existingDates);

  const stats = { confirmed: 0, cancelled: 0, expired: 0, berths: 0, revenue: 0, refunds: 0, skipped: 0, errors: 0 };
  let firstError = null;
  const record = (bk) => {
    stats[bk.fate] += 1;
    if (bk.fate === "expired") return;
    stats.revenue += bk.amount;
    if (bk.fate === "cancelled") stats.refunds += bk.refund;
    else stats.berths += bk.passengers.length;
  };

  async function insert(bk) {
    const { data: pnr, error } = await sb.rpc("create_booking", {
      p_service: bk.service,
      p_date: bk.date,
      p_from: bk.from,
      p_to: bk.to,
      p_seg_from: bk.seg[0],
      p_seg_to: bk.seg[1],
      p_seats: bk.passengers.map((p) => p.seat),
      p_genders: bk.passengers.map((p) => p.gender),
      p_passengers: bk.passengers,
      p_phone: bk.phone,
      p_email: "",
      p_amount: bk.amount,
      p_hold_minutes: Number(net.settings.holdMinutes) || 10,
    });
    if (error) {
      if (error.message?.includes("SEAT_TAKEN")) {
        stats.skipped += 1;
        return;
      }
      throw new Error(error.message);
    }
    const patch = { created_at: bk.created.toISOString(), hold_until: null };
    if (bk.fate === "expired") patch.status = "expired";
    else {
      patch.status = bk.fate;
      patch.paid_at = bk.paid.toISOString();
      patch.payment_ref = "UPI" + istStamp(bk.paid);
      if (bk.fate === "cancelled") {
        patch.cancelled_at = bk.cancelled.toISOString();
        patch.refund_amount = bk.refund;
      }
    }
    const upd = await sb.from("bookings").update(patch).eq("pnr", pnr).select("id").single();
    if (upd.error) throw new Error(upd.error.message);
    if (bk.fate !== "confirmed") {
      const del = await sb.from("booked_seats").delete().eq("booking_id", upd.data.id);
      if (del.error) throw new Error(del.error.message);
    }
    record(bk);
  }

  if (DRY) {
    for (const bk of [...bookings, ...abandoned]) record(bk);
  } else {
    const all = [...bookings, ...abandoned]; // abandoned last: they use berths that stay free
    let done = 0;
    console.log(`Creating ${num(all.length)} bookings on ${trips.length} trips (${CONCURRENCY} at a time) ...`);
    const run = (list) =>
      pool(list, CONCURRENCY, async (bk) => {
        try {
          await insert(bk);
        } catch (err) {
          stats.errors += 1;
          firstError ??= err.message;
          if (stats.errors >= 25 && stats.errors > stats.confirmed) fail(`Stopping: too many errors. First error: ${firstError}`);
        }
        done += 1;
        if (done % 250 === 0) console.log(`  ${num(done)} of ${num(all.length)}`);
      });
    await run(bookings);
    await run(abandoned);

    if (expenses.length) {
      console.log(`Adding ${num(expenses.length)} expenses ...`);
      const { error } = await sb.from("expenses").insert(expenses);
      if (error) fail(`Could not add expenses: ${error.message}`);
    }
  }

  const expenseTotal = expenses.reduce((n, e) => n + e.amount, 0);
  const seconds = Math.round((Date.now() - t0) / 1000);
  console.log(`\n${DRY ? "Dry run (nothing written)" : "Demo data added"} in ${seconds} s`);
  console.log(
    `  Network          ${note}: ${num(running.length)} timings on ${num(new Set(running.map((s) => s.bus_code)).size)} coaches, ${num(net.stops.filter((x) => x.active).length)} stops`,
  );
  console.log(`  Trips            ${num(trips.length)}, ${START} to ${END}`);
  console.log(
    `  Bookings         ${num(stats.confirmed + stats.cancelled + stats.expired)}: ${num(stats.confirmed)} confirmed, ${num(stats.cancelled)} cancelled, ${num(stats.expired)} expired`,
  );
  console.log(`  Berths sold      ${num(stats.berths)} (each part of the route counted)`);
  console.log(`  Revenue          ${inr(stats.revenue)}, refunds ${inr(stats.refunds)}, net ${inr(stats.revenue - stats.refunds)}`);
  if (trips.length) console.log(`  Per trip         about ${inr((stats.revenue - stats.refunds) / trips.length)} net`);
  console.log(`  Expenses         ${inr(expenseTotal)} in ${num(expenses.length)} rows, ${START} to ${today}`);
  if (stats.skipped) console.log(`  Skipped          ${num(stats.skipped)} bookings: berths already taken`);
  if (stats.errors) console.log(`  Errors           ${num(stats.errors)}. First: ${firstError}`);
}

main().catch((err) => fail(err?.stack ?? String(err)));
