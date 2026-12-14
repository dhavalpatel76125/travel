import Link from "next/link";
import { getNetwork } from "@/lib/network";
import { isDbConfigured, getTakenSeats } from "@/lib/db";
import {
  activeStops,
  addDays,
  capacity,
  contact,
  formatDate,
  formatDuration,
  formatINR,
  formatTime,
  isBlocked,
  isSeat,
  journey,
  servicesFor,
  stopName,
} from "@/lib/trips";
import { SearchBar } from "@/components/booking/search-bar";
import {
  bookingWindow,
  checkTrip,
  coachModel,
  daysAt,
  daysLabel,
  fareRange,
  listNames,
  param,
  takenMap,
  tripQuery,
  validFare,
} from "@/components/booking/trip-params";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function readParams(searchParams) {
  const sp = await searchParams;
  return { from: param(sp?.from), to: param(sp?.to), date: param(sp?.date) };
}

export async function generateMetadata({ searchParams }) {
  const net = await getNetwork();
  const trip = checkTrip(net, await readParams(searchParams));
  if (!trip.ok) return { title: "Find a bus" };
  const from = stopName(net, trip.from);
  const to = stopName(net, trip.to);
  return {
    title: `Buses from ${from} to ${to}`,
    description: `${coachModel(net)} buses from ${from} to ${to} on ${formatDate(trip.date)}: timings, fares and berths left.`,
  };
}

/** Berths that can still be sold: the bus's capacity minus taken berths that are real and not blocked. */
function berthsLeft(bus, taken) {
  const sold = Object.keys(takenMap(taken)).filter((code) => isSeat(bus, code) && !isBlocked(bus, code)).length;
  return Math.max(0, capacity(bus) - sold);
}

/**
 * Services on this route that have a fare, split into the ones that run on the travel date (`rows`, sorted by
 * departure, with berths left when the database answers) and the weekdays the route runs at all (`days`).
 */
async function loadResults(net, trip) {
  const now = Date.now();
  const all = servicesFor(net, trip.from, trip.to)
    .map((service) => journey(net, service, trip.from, trip.to, trip.date))
    .filter((j) => j.bus && validFare(j.fare));
  const days = [...new Set(all.flatMap((j) => daysAt(j.service, trip.from)))];
  const rows = all
    .filter((j) => j.runs)
    .sort((a, b) => a.departAt - b.departAt)
    .map((j) => ({ j, departed: j.departAt.getTime() <= now, left: null }));

  if (!isDbConfigured()) return { rows, days, db: "off" };
  try {
    await Promise.all(
      rows
        .filter((r) => !r.departed)
        .map(async (r) => {
          const taken = await getTakenSeats(r.j.service.code, r.j.tripDate, r.j.segment[0], r.j.segment[1]);
          r.left = berthsLeft(r.j.bus, taken);
        }),
    );
    return { rows, days, db: "ok" };
  } catch (err) {
    console.error("search: getTakenSeats failed", err);
    return { rows, days, db: "error" };
  }
}

/** Seven travel dates around the chosen one, inside the booking window. */
function dateStrip(net, date) {
  const { first, last } = bookingWindow(net);
  let start = addDays(date, -3);
  if (start < first) start = first;
  const latestStart = addDays(last, -6);
  if (start > latestStart) start = latestStart < first ? first : latestStart;
  return Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d <= last);
}

export default async function SearchPage({ searchParams }) {
  const net = await getNetwork();
  const raw = await readParams(searchParams);
  const trip = checkTrip(net, raw);
  const { first, last } = bookingWindow(net);
  const stops = activeStops(net).map(({ code, name }) => ({ code, name }));

  if (!trip.ok) {
    const asked = Boolean(raw.from || raw.to || raw.date);
    return (
      <section className="wrap py-12 sm:py-16">
        <h1 className="h2">Find a bus</h1>
        <p className="lead mt-3 text-muted">Choose where you board, where you get off and the travel date.</p>
        <div className="card mt-8 p-5 sm:p-6">
          <SearchBar
            key={`${raw.from}-${raw.to}-${raw.date}`}
            stops={stops}
            from={trip.errors.from ? "" : trip.from}
            to={trip.errors.to ? "" : trip.to}
            date={trip.errors.date ? "" : trip.date}
            min={first}
            max={last}
            errors={asked ? trip.errors : {}}
          />
        </div>
      </section>
    );
  }

  const { rows, days, db } = await loadResults(net, trip);
  const dates = dateStrip(net, trip.date);
  const from = stopName(net, trip.from);
  const to = stopName(net, trip.to);
  const { phone, phoneHref } = contact(net);

  let empty = null;
  if (rows.length === 0 && days.length > 0) {
    empty = `No bus from ${from} to ${to} on ${formatDate(trip.date, { weekday: "long" })}. Buses on this route run on ${daysLabel(days)}.`;
  } else if (rows.length === 0) {
    empty = `No bus runs from ${from} to ${to}. Our coaches run between ${listNames(stops.map((s) => s.name))}.`;
  }

  return (
    <div className="wrap py-10 sm:py-14">
      <header>
        <h1 className="h2">
          {from} to {to}
        </h1>
        <p className="lead mt-2 text-muted">
          {formatDate(trip.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </p>
      </header>

      <div className="card mt-8 p-5 sm:p-6">
        <h2 className="sr-only">Change search</h2>
        <SearchBar
          key={`${trip.from}-${trip.to}-${trip.date}`}
          stops={stops}
          from={trip.from}
          to={trip.to}
          date={trip.date}
          min={first}
          max={last}
        />
      </div>

      <nav aria-label="Travel dates" className="relative mt-6 -mx-1 overflow-x-auto">
        <ul className="flex gap-2 px-1 pb-1">
          {dates.map((d) => {
            const current = d === trip.date;
            return (
              <li key={d} className="shrink-0">
                <Link
                  href={`/search?${tripQuery({ from: trip.from, to: trip.to, date: d })}`}
                  aria-current={current ? "date" : undefined}
                  className={cn(
                    "flex min-h-14 min-w-[76px] flex-col items-center justify-center rounded-sm border px-3 py-2 text-center transition-colors",
                    current
                      ? "border-action bg-action text-action-ink"
                      : "border-line bg-paper hover:border-line-strong",
                  )}
                >
                  <span className={cn("text-[13px] font-medium", current ? "" : "text-muted")}>
                    {formatDate(d, { weekday: "short" })}
                  </span>
                  <span className="text-[15px] font-medium">{formatDate(d, { day: "numeric", month: "short" })}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section aria-labelledby="results-heading" className="mt-10">
        <h2 id="results-heading" className="h3">
          {rows.length === 0 ? "No buses" : rows.length === 1 ? "1 bus" : `${rows.length} buses`} on {formatDate(trip.date)}
        </h2>

        {db === "off" && rows.length > 0 && (
          <p className="mt-4 rounded-md bg-warn-soft px-4 py-3 text-[15px] text-warn">
            Online booking opens once the booking database is connected. Timings and fares below are from the timetable.
          </p>
        )}
        {db === "error" && (
          <p className="mt-4 rounded-md bg-danger-soft px-4 py-3 text-[15px] text-danger">
            Berths left could not be loaded. Refresh the page in a minute, or call{" "}
            <a className="link" href={phoneHref}>
              {phone}
            </a>{" "}
            to book.
          </p>
        )}

        {empty ? (
          <p className="mt-4 text-muted">{empty}</p>
        ) : (
          <ul className="mt-4 grid gap-4">
            {rows.map(({ j, departed, left }) => (
              <ResultCard key={j.service.code} net={net} j={j} departed={departed} left={left} db={db} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Which deck costs more, and by how much (only called when the price differs between decks). */
function deckNote(bus) {
  const extra = bus.lower_extra;
  return extra > 0 ? `Lower berths cost ${formatINR(extra)} more` : `Upper berths cost ${formatINR(-extra)} more`;
}

function ResultCard({ net, j, departed, left, db }) {
  const nextDay = j.arriveDate > j.travelDate;
  const night = j.service.shift === "night";
  const full = left === 0;
  const canBook = !departed && db !== "off" && !full;
  const href = `/book/${j.service.code}?${tripQuery({ from: j.from, to: j.to, date: j.travelDate })}`;
  const price = fareRange(j.bus, j.fare);
  const varies = price.max > price.min;

  let berths;
  if (departed) berths = null;
  else if (db === "off") berths = <span className="text-muted">Berths left: not available yet</span>;
  else if (left === null) berths = <span className="text-muted">Berths left: not loaded</span>;
  else if (full) berths = <span className="font-medium text-danger">No berths left</span>;
  else
    berths = (
      <span className={cn("font-medium", left <= 5 ? "text-warn" : "text-ok")}>
        {left === 1 ? "1 berth left" : `${left} berths left`}
      </span>
    );

  return (
    <li className={cn("card p-5 sm:p-6", departed && "bg-bg")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="text-[17px] font-medium">{j.service.code}</h3>
        <span className={cn("pill", night ? "bg-inv text-inv-ink" : "bg-action-soft text-action")}>
          {night ? "Night" : "Day"}
        </span>
        {j.bus.model && <span className="meta">{j.bus.model}</span>}
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 sm:gap-6">
          <div>
            <dt className="sr-only">Departs</dt>
            <dd>
              <span className={cn("block text-[20px] font-medium leading-tight sm:text-[24px]", departed && "text-muted")}>
                {formatTime(j.departTime)}
              </span>
              <span className="meta block">{stopName(net, j.from)}</span>
            </dd>
          </div>
          <div className="pt-2 text-center">
            <dt className="sr-only">Duration</dt>
            <dd>
              <span className="meta block">{formatDuration(j.minutes)}</span>
              <span aria-hidden="true" className="mt-1 block h-px bg-line-strong" />
            </dd>
          </div>
          <div className="text-right">
            <dt className="sr-only">Arrives</dt>
            <dd>
              <span className={cn("block text-[20px] font-medium leading-tight sm:text-[24px]", departed && "text-muted")}>
                {formatTime(j.arriveTime)}
              </span>
              <span className="meta block">
                {stopName(net, j.to)}
                {nextDay && <span className="whitespace-nowrap font-medium text-ink"> +1&nbsp;day</span>}
              </span>
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between md:border-t-0 md:pt-0 md:gap-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 sm:block sm:text-right">
            <p>
              {varies && <span className="meta">from </span>}
              <span className="text-[22px] font-medium">{formatINR(price.min)}</span>
              {!varies && <span className="meta"> per berth</span>}
            </p>
            {varies && <p className="meta">{deckNote(j.bus)}</p>}
            {berths && <p className="text-[14px]">{berths}</p>}
          </div>
          {departed ? (
            <span className="pill self-start bg-surface text-muted sm:self-center">Departed</span>
          ) : canBook ? (
            <Link href={href} className="btn btn-primary w-full sm:w-auto">
              Select berths
            </Link>
          ) : (
            <button type="button" className="btn btn-primary w-full sm:w-auto" disabled>
              Select berths
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
