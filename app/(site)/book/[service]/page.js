import Link from "next/link";
import { notFound } from "next/navigation";
import { getNetwork } from "@/lib/network";
import { getTakenSeats, isDbConfigured } from "@/lib/db";
import {
  addDays,
  contact,
  formatDate,
  formatDuration,
  formatINR,
  formatTime,
  getService,
  journey,
  serviceBus,
  stopName,
} from "@/lib/trips";
import { BerthBooking } from "@/components/booking/berth-booking";
import {
  bookingWindow,
  checkTrip,
  daysAt,
  daysLabel,
  fareRange,
  param,
  servesJourney,
  tripQuery,
  validFare,
} from "@/components/booking/trip-params";

export const dynamic = "force-dynamic";

async function readInput(net, params, searchParams) {
  const { service } = await params;
  const sp = await searchParams;
  let code = "";
  try {
    code = decodeURIComponent(String(service ?? "")).trim().toUpperCase();
  } catch {
    code = "";
  }
  return { code, trip: checkTrip(net, { from: param(sp?.from), to: param(sp?.to), date: param(sp?.date) }) };
}

export async function generateMetadata({ params, searchParams }) {
  const net = await getNetwork();
  const { code, trip } = await readInput(net, params, searchParams);
  if (!getService(net, code) || !trip.ok) return { title: "Choose berths" };
  return { title: `Choose berths on ${code}, ${stopName(net, trip.from)} to ${stopName(net, trip.to)}` };
}

/** The parts of the bus the berth map needs (sent to the browser). */
function berthPlan({ code, name, layout, lower_rows, upper_rows, blocked, lower_extra }) {
  return { code, name, layout, lower_rows, upper_rows, blocked, lower_extra };
}

function hasDeparted(j) {
  return j.departAt.getTime() <= Date.now();
}

async function loadTaken(j) {
  if (!isDbConfigured()) return { taken: [], db: "off" };
  try {
    const rows = await getTakenSeats(j.service.code, j.tripDate, j.segment[0], j.segment[1]);
    return { taken: (rows ?? []).map((r) => ({ seat: r.seat, gender: r.gender ?? null })), db: "ok" };
  } catch (err) {
    console.error("book: getTakenSeats failed", err);
    return { taken: [], db: "error" };
  }
}

export default async function BookPage({ params, searchParams }) {
  const net = await getNetwork();
  const { code, trip } = await readInput(net, params, searchParams);
  const service = getService(net, code);
  if (!service) notFound();
  const bus = serviceBus(net, service);
  const { phone, phoneHref } = contact(net);
  const name = (stop) => stopName(net, stop);

  const searchHref = trip.from && trip.to ? `/search?${tripQuery(trip)}` : "/search";

  if (!trip.ok) {
    return (
      <Problem title="This journey cannot be booked" href={searchHref} action="Search buses">
        <p className="mt-4">This link is missing a stop or has a date we cannot book. Search again to pick your bus.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {Object.values(trip.errors).map((e) => (
            <li key={e}>{e}.</li>
          ))}
        </ul>
      </Problem>
    );
  }

  if (!service.active || !bus?.active) {
    return (
      <Problem title="This journey cannot be booked" href={searchHref} action="Search buses">
        <p className="mt-4">{code} is not taking bookings at the moment. Search again to see the buses that are.</p>
      </Problem>
    );
  }

  if (!servesJourney(net, code, trip.from, trip.to)) {
    return (
      <Problem title="This journey cannot be booked" href={searchHref} action="Search buses">
        <p className="mt-4">
          {code} does not run from {name(trip.from)} to {name(trip.to)}.
        </p>
      </Problem>
    );
  }

  const j = journey(net, service, trip.from, trip.to, trip.date);

  if (!j.runs) {
    const days = daysLabel(daysAt(service, trip.from));
    return (
      <Problem title="This bus does not run on this date" href={searchHref} action="See buses on this date">
        <p className="mt-4">
          {code} does not leave {name(trip.from)} on {formatDate(trip.date, { weekday: "long" })}.
          {days ? ` It runs on ${days}.` : ""}
        </p>
      </Problem>
    );
  }

  if (!validFare(j.fare)) {
    return (
      <Problem title="This journey cannot be booked online" href={searchHref} action="Search buses">
        <p className="mt-4">
          There is no fare from {name(trip.from)} to {name(trip.to)} yet. To book, call{" "}
          <a className="link text-ink" href={phoneHref}>
            {phone}
          </a>
          .
        </p>
      </Problem>
    );
  }

  if (hasDeparted(j)) {
    const { last } = bookingWindow(net);
    const next = addDays(trip.date, 1);
    const nextHref = `/search?${tripQuery({ from: trip.from, to: trip.to, date: next <= last ? next : trip.date })}`;
    return (
      <Problem title="This bus has left" href={nextHref} action="See buses for the next day">
        <p className="mt-4">
          {code} left {name(trip.from)} at {formatTime(j.departTime)} on {formatDate(trip.date)}.
        </p>
      </Problem>
    );
  }

  const { taken, db } = await loadTaken(j);
  const nextDay = j.arriveDate > j.travelDate;
  const night = service.shift === "night";
  const price = fareRange(bus, j.fare);
  const varies = price.max > price.min;

  return (
    <div className="wrap py-10 sm:py-14">
      <Link href={searchHref} className="link meta inline-flex min-h-11 items-center gap-1.5">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        All buses on {formatDate(trip.date)}
      </Link>

      <header className="mt-3">
        <h1 className="h2">
          {name(trip.from)} to {name(trip.to)}
        </h1>
        <p className="lead mt-2 text-muted">
          {code}, {night ? "night" : "day"} bus,{" "}
          {formatDate(trip.date, { weekday: "long", day: "numeric", month: "long" })}
        </p>
      </header>

      <dl className="card mt-8 grid grid-cols-2 gap-x-6 gap-y-5 p-5 sm:p-6 md:grid-cols-5">
        <div>
          <dt className="meta">Departs</dt>
          <dd className="mt-1">
            <span className="block text-[18px] font-medium">{formatTime(j.departTime)}</span>
            <span className="block text-[15px]">
              {name(j.from)}, {formatDate(j.travelDate)}
            </span>
          </dd>
        </div>
        <div>
          <dt className="meta">Arrives</dt>
          <dd className="mt-1">
            <span className="block text-[18px] font-medium">
              {formatTime(j.arriveTime)}
              {nextDay && <span className="whitespace-nowrap text-[14px] font-medium text-muted"> +1&nbsp;day</span>}
            </span>
            <span className="block text-[15px]">
              {name(j.to)}, {formatDate(j.arriveDate)}
            </span>
          </dd>
        </div>
        <div>
          <dt className="meta">Duration</dt>
          <dd className="mt-1 text-[18px] font-medium">{formatDuration(j.minutes)}</dd>
        </div>
        <div>
          <dt className="meta">Coach</dt>
          <dd className="mt-1 text-[15px]">{bus.model || bus.name}</dd>
        </div>
        <div className="col-span-2 md:col-span-1">
          <dt className="meta">Fare</dt>
          <dd className="mt-1">
            {varies && <span className="text-[15px]">from </span>}
            <span className="text-[18px] font-medium">{formatINR(price.min)}</span>
            {!varies && <span className="text-[15px]"> per berth</span>}
            {varies && (
              <span className="block text-[15px]">
                {bus.lower_extra > 0 ? "Lower" : "Upper"} berths {formatINR(price.max)}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {db === "off" && (
        <p className="mt-6 rounded-md bg-warn-soft px-4 py-3 text-[15px] text-warn">
          Online booking opens once the booking database is connected. You can try the berth map; to book now, call{" "}
          <a className="link" href={phoneHref}>
            {phone}
          </a>
          .
        </p>
      )}
      {db === "error" && (
        <p className="mt-6 rounded-md bg-danger-soft px-4 py-3 text-[15px] text-danger">
          Booked berths could not be loaded, so the map may show some as free. It refreshes every few seconds, or call{" "}
          <a className="link" href={phoneHref}>
            {phone}
          </a>{" "}
          to book.
        </p>
      )}

      <BerthBooking
        serviceCode={code}
        from={trip.from}
        to={trip.to}
        travelDate={trip.date}
        tripDate={j.tripDate}
        bus={berthPlan(bus)}
        fare={j.fare}
        maxSeats={net.settings.maxSeatsPerBooking}
        holdMinutes={net.settings.holdMinutes}
        initialTaken={taken}
        live={db !== "off"}
      />
    </div>
  );
}

function Problem({ title, href, action, children }) {
  return (
    <section className="wrap py-12 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="h2">{title}</h1>
        <div className="lead text-muted">{children}</div>
        <Link href={href} className="btn btn-primary btn-lg mt-8">
          {action}
        </Link>
      </div>
    </section>
  );
}
