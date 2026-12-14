import Link from "next/link";
import { isDbConfigured } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import {
  addDays,
  capacity,
  formatDate,
  formatTime,
  getService,
  isISODate,
  layoutOf,
  runsOn,
  serviceBus,
  stopIndex,
  stopName,
  todayIST,
} from "@/lib/trips";
import { loadTripBookings } from "@/app/admin/_lib/data";
import { coachLabel, genderLabel, inr, one, timingFlag } from "@/app/admin/_lib/format";
import { cn } from "@/lib/utils";
import { DbNotice, Empty, PageHeader, StatusPill, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { BerthChart, BerthLegend, compareSeats } from "@/components/admin/berth-chart";
import { PrintButton } from "@/components/admin/print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Trips" };

function href(date, service) {
  return `/admin/trips?date=${date}${service ? `&service=${encodeURIComponent(service)}` : ""}`;
}

/** "9:00 pm" for a stop of the timing, or "" when the timing no longer stops there. */
function stopTime(service, code) {
  const s = service ? service.stops[stopIndex(service, code)] : null;
  return s ? formatTime(s.time) : "";
}

function placeAndTime(net, service, code) {
  const t = stopTime(service, code);
  return t ? `${stopName(net, code)}, ${t}` : stopName(net, code);
}

/** Bookings of one timing on the day: occupants per berth for the chart, the manifest, and counts. */
function tripView(code, service, bookings) {
  const own = bookings.filter((b) => b.service_code === code);
  const order = (stop) => (service ? stopIndex(service, stop) : 0);
  const occupants = {};
  const manifest = [];
  for (const b of own) {
    const pending = b.status === "pending";
    for (const p of b.passengers ?? []) {
      (occupants[p.seat] ??= []).push({
        name: p.name,
        gender: p.gender,
        age: p.age,
        from: b.from_stop,
        to: b.to_stop,
        pending,
        order: order(b.from_stop),
      });
      manifest.push({ ...p, from: b.from_stop, to: b.to_stop, phone: b.phone, pnr: b.pnr, status: b.status });
    }
  }
  for (const list of Object.values(occupants)) list.sort((a, b) => a.order - b.order);
  manifest.sort((a, b) => order(a.from) - order(b.from) || compareSeats(a.seat, b.seat));
  const confirmed = own.filter((b) => b.status === "confirmed");
  return {
    occupants,
    manifest,
    sold: confirmed.reduce((n, b) => n + b.seats.length, 0),
    held: own.filter((b) => b.status === "pending").reduce((n, b) => n + b.seats.length, 0),
    revenue: confirmed.reduce((n, b) => n + b.amount, 0),
  };
}

const FLAG_TEXT = {
  deleted: "Timing deleted",
  inactive: "Timing switched off",
  "coach deleted": "Coach deleted",
  "coach inactive": "Coach switched off",
  "not scheduled this day": "Not scheduled this day",
};

export default async function TripsPage({ searchParams }) {
  const sp = await searchParams;
  const today = todayIST();
  const date = isISODate(one(sp.date)) ? one(sp.date) : today;
  const longDate = formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  if (!isDbConfigured()) {
    return (
      <>
        <PageHeader title="Trips" description={longDate} />
        <DbNotice />
      </>
    );
  }

  const [net, bookings] = await Promise.all([getNetwork(), loadTripBookings(date)]);

  // Timings that run on this day, plus any other timing (switched off, other weekday, deleted) that has bookings on it.
  const booked = new Set(bookings.map((b) => b.service_code));
  const firstTime = (s) => s.stops[0]?.time ?? "99:99";
  const trips = net.services
    .filter((s) => (s.active && serviceBus(net, s)?.active && runsOn(s, date)) || booked.has(s.code))
    .sort((a, b) => firstTime(a).localeCompare(firstTime(b)) || a.code.localeCompare(b.code, "en", { numeric: true }))
    .map((s) => ({ code: s.code, service: s, flag: timingFlag(net, s, date) }));
  for (const code of [...booked].sort()) {
    if (!getService(net, code)) trips.push({ code, service: null, flag: "deleted" });
  }

  const wanted = one(sp.service).toUpperCase();
  const only = trips.some((t) => t.code === wanted) ? wanted : "";
  const shown = only ? trips.filter((t) => t.code === only) : trips;

  return (
    <>
      <PageHeader
        title="Trips"
        description={`Coaches leaving on ${longDate}${date === today ? " (today)" : ""}`}
        actions={<PrintButton />}
      />

      <div className="no-print mb-8 flex flex-col gap-5">
        <form action="/admin/trips" method="get" className="flex flex-wrap items-end gap-3">
          {only ? <input type="hidden" name="service" value={only} /> : null}
          <div className="min-w-0 max-w-full">
            <label htmlFor="trip-date" className="label">
              Trip date
            </label>
            <div className="flex items-center gap-2">
              <Link
                href={href(addDays(date, -1), only)}
                className="btn btn-secondary h-12 w-12 shrink-0 px-0"
                aria-label="Previous day"
                title="Previous day"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M10 3L5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <input
                id="trip-date"
                name="date"
                type="date"
                defaultValue={date}
                className="field w-auto min-w-0 flex-1 sm:w-[180px] sm:flex-none"
                required
              />
              <Link
                href={href(addDays(date, 1), only)}
                className="btn btn-secondary h-12 w-12 shrink-0 px-0"
                aria-label="Next day"
                title="Next day"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </div>
          <button type="submit" className="btn btn-secondary h-12">
            Show trips
          </button>
          {date !== today ? (
            <Link href={href(today, only)} className="link mb-1 inline-flex min-h-11 items-center text-[14px]">
              Back to today
            </Link>
          ) : null}
        </form>

        {trips.length ? (
          <nav aria-label="Choose a trip" className="flex flex-wrap gap-2">
            {[
              { code: "", label: "All trips" },
              ...trips.map((t) => ({
                code: t.code,
                label: t.service
                  ? `${t.code}, ${formatTime(firstTime(t.service))} from ${stopName(net, t.service.stops[0].stop)}`
                  : t.code,
                flag: t.flag,
              })),
            ].map((t) => {
              const active = t.code === only;
              return (
                <Link
                  key={t.code || "all"}
                  href={href(date, t.code)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-full border px-4 py-1.5 text-[14px] font-medium transition-colors",
                    active ? "border-action bg-action-soft text-action" : "border-line-strong hover:bg-surface",
                  )}
                >
                  {t.label}
                  {t.flag ? <span className="ml-1.5 font-normal text-muted">· {FLAG_TEXT[t.flag]}</span> : null}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </div>

      {shown.length === 0 ? <Empty>No coaches run on {formatDate(date)} and no bookings are on that day.</Empty> : null}

      {shown.map(({ code, service, flag }, i) => {
        const v = tripView(code, service, bookings);
        const bus = service ? serviceBus(net, service) : null;
        const first = service?.stops[0];
        const last = service?.stops[service.stops.length - 1];
        const titleId = `trip-${code}`;
        return (
          <section
            key={code}
            aria-labelledby={titleId}
            className={cn("card mt-6 p-4 first-of-type:mt-0 sm:p-6", i > 0 && "print:break-before-page")}
          >
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <h2 id={titleId} className="h3">
                  {code}
                  {service ? `: ${stopName(net, first.stop)} to ${stopName(net, last.stop)}` : ""}
                </h2>
                {flag ? <p className="pill mt-1.5 bg-warn-soft text-warn">{FLAG_TEXT[flag]}</p> : null}
                <p className="meta mt-0.5">
                  {service ? (
                    <>
                      {coachLabel(net, service.bus_code)}
                      {bus ? ` (${layoutOf(bus).label.split(":")[0]}, ${capacity(bus)} berths for sale)` : ""} · leaves{" "}
                      {formatTime(first.time)}, {formatDate(date)} · arrives {formatTime(last.time)}
                      {last.day ? `, ${formatDate(addDays(date, last.day))}` : ""}
                    </>
                  ) : (
                    "This timing was deleted. The passengers below come from the bookings."
                  )}
                </p>
              </div>
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
                <div className="flex gap-1.5">
                  <dt className="text-muted">Berths sold</dt>
                  <dd className="font-medium tabular-nums">{v.sold}</dd>
                </div>
                {v.held ? (
                  <div className="flex gap-1.5">
                    <dt className="text-muted">On hold</dt>
                    <dd className="font-medium tabular-nums">{v.held}</dd>
                  </div>
                ) : null}
                <div className="flex gap-1.5">
                  <dt className="text-muted">Fares</dt>
                  <dd className="font-medium tabular-nums">{inr(v.revenue)}</dd>
                </div>
              </dl>
            </div>

            {bus ? (
              <>
                <div className="mt-5 print:hidden">
                  <BerthLegend
                    stops={service.stops.map((s) => ({ code: s.stop, name: stopName(net, s.stop) }))}
                    blocked={(bus.blocked ?? []).length > 0}
                  />
                </div>
                <div className="mt-4 print:hidden">
                  <BerthChart bus={bus} occupants={v.occupants} label={`${code} berths`} />
                </div>
              </>
            ) : (
              <p className="meta mt-5 print:hidden">
                No berth chart: {service ? "the coach of this timing was deleted." : "this timing was deleted."}
              </p>
            )}

            <h3 className="mt-8 text-[16px] font-medium print:mt-4">Passenger manifest</h3>
            <p className="meta mb-3">Sorted by boarding stop, then berth.</p>
            {v.manifest.length ? (
              <TableWrap label={`${code} passenger manifest`} className="print:overflow-visible">
                <Table className="min-w-[980px] print:min-w-0 print:text-[12px]">
                  <thead>
                    <tr>
                      <Th>Berth</Th>
                      <Th>Name</Th>
                      <Th num>Age</Th>
                      <Th>Gender</Th>
                      <Th>Boarding</Th>
                      <Th>Drop</Th>
                      <Th>Phone</Th>
                      <Th>PNR</Th>
                      <Th>Status</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.manifest.map((p) => (
                      <tr key={`${p.pnr}-${p.seat}`}>
                        <Td className="font-medium">{p.seat}</Td>
                        <Td>{p.name}</Td>
                        <Td num>{p.age}</Td>
                        <Td>{genderLabel(p.gender)}</Td>
                        <Td className="whitespace-nowrap">{placeAndTime(net, service, p.from)}</Td>
                        <Td className="whitespace-nowrap">{placeAndTime(net, service, p.to)}</Td>
                        <Td className="whitespace-nowrap tabular-nums">{p.phone}</Td>
                        <Td>
                          <Link href={`/admin/bookings/${p.pnr}`} className="link -my-2 inline-block py-2">
                            {p.pnr}
                          </Link>
                        </Td>
                        <Td>
                          <StatusPill status={p.status} />
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            ) : (
              <Empty>No passengers on this trip yet.</Empty>
            )}
          </section>
        );
      })}
    </>
  );
}
