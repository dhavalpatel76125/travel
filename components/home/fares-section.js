import { activeStops, contact, fareFor, formatINR, formatTime, stopName } from "@/lib/trips";
import {
  daysAt,
  daysLabel,
  listNames,
  liveServices,
  runsDaily,
  validFare,
  visibleStops,
} from "@/components/booking/trip-params";

const SHIFT = { day: "Day", night: "Night" };

/** Live services with their first and last active stop; along the stop order first, earliest departure first. */
function servicesInOrder(net, order) {
  return liveServices(net)
    .map((service) => {
      const calls = visibleStops(net, service);
      const first = calls[0];
      const last = calls[calls.length - 1];
      return { service, first, last, forward: order.indexOf(last.stop) > order.indexOf(first.stop) };
    })
    .sort((a, b) => b.forward - a.forward || a.first.time.localeCompare(b.first.time));
}

/** Fares between active stops, in stop order; pairs without a fare are left out. */
function faresInOrder(net, stops) {
  const rows = [];
  stops.forEach((a, i) => {
    for (const b of stops.slice(i + 1)) {
      const amount = fareFor(net, a.code, b.code);
      if (validFare(amount)) rows.push({ key: `${a.code}-${b.code}`, a: a.name, b: b.name, amount });
    }
  });
  return rows;
}

/** "Lower berths on Coach 1 cost ₹100 more." per extra amount, for active buses that charge one. */
function lowerExtraNotes(net) {
  const byAmount = new Map();
  for (const bus of net.buses) {
    if (!bus.active || !(bus.lower_extra > 0)) continue;
    byAmount.set(bus.lower_extra, [...(byAmount.get(bus.lower_extra) ?? []), bus.name]);
  }
  return [...byAmount.entries()].map(([amount, names]) => `Lower berths on ${listNames(names)} cost ${formatINR(amount)} more.`);
}

function Arrow() {
  return (
    <>
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mx-1.5 inline-block align-[-2px] text-muted"
      >
        <path d="M2 8h12M10 4l4 4-4 4" />
      </svg>
      <span className="sr-only"> to </span>
    </>
  );
}

export function FaresSection({ net }) {
  const stops = activeStops(net);
  const order = stops.map((s) => s.code);
  const services = servicesInOrder(net, order);
  const fares = faresInOrder(net, stops);
  const extras = lowerExtraNotes(net);
  const allDaily = services.every((s) => runsDaily(s.service));
  const { phone, phoneHref } = contact(net);

  return (
    <section id="fares" aria-labelledby="fares-title" className="py-20 lg:py-28">
      <div className="wrap">
        <h2 id="fares-title" className="h2">
          Timetable and fares
        </h2>
        <p className="lead mt-5 max-w-2xl text-muted">
          {services.length === 0 ? "" : allDaily ? "Each service runs every day. " : "Some services run only on certain days. "}
          Times are India time.
        </p>

        <div className="mt-12 grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 lg:col-span-7">
            <h3 id="timetable-title" className="h3">
              Timetable
            </h3>
            {services.length === 0 ? (
              <p className="mt-4 text-muted">No services are running at the moment.</p>
            ) : (
              <div
                role="region"
                tabIndex={0}
                aria-labelledby="timetable-title"
                className="relative mt-4 overflow-x-auto rounded-md border border-line bg-paper"
              >
                <table aria-labelledby="timetable-title" className="w-full min-w-[620px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line text-[14px] text-muted">
                      <th scope="col" className="px-4 py-3 font-medium">Service</th>
                      <th scope="col" className="px-4 py-3 font-medium">Route</th>
                      <th scope="col" className="px-4 py-3 font-medium">Departs</th>
                      <th scope="col" className="px-4 py-3 font-medium">Arrives</th>
                      <th scope="col" className="px-4 py-3 font-medium">Day or night</th>
                      <th scope="col" className="px-4 py-3 font-medium">Runs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {services.map(({ service: s, first, last }) => {
                      const days = (last.day ?? 0) - (first.day ?? 0);
                      return (
                        <tr key={s.code}>
                          <th scope="row" className="px-4 py-4 font-medium tabular-nums">{s.code}</th>
                          <td className="whitespace-nowrap px-4 py-4">
                            {stopName(net, first.stop)}
                            <Arrow />
                            {stopName(net, last.stop)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 tabular-nums">{formatTime(first.time)}</td>
                          <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                            {formatTime(last.time)}
                            {days > 0 && <span className="ml-1.5 text-[14px] text-muted">+{days} day</span>}
                          </td>
                          <td className="px-4 py-4">{SHIFT[s.shift] ?? ""}</td>
                          <td className="px-4 py-4">{daysLabel(daysAt(s, first.stop))}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <h3 id="fares-table-title" className="h3">
              Fare for one berth
            </h3>
            {fares.length === 0 ? (
              <p className="mt-4 text-muted">
                Fares are not published at the moment. Call{" "}
                <a className="link text-ink" href={phoneHref}>
                  {phone}
                </a>{" "}
                for the fare.
              </p>
            ) : (
              <>
                <div className="mt-4 overflow-hidden rounded-md border border-line bg-paper">
                  <table aria-labelledby="fares-table-title" className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line text-[14px] text-muted">
                        <th scope="col" className="px-4 py-3 font-medium">Between</th>
                        <th scope="col" className="px-4 py-3 text-right font-medium">Fare</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {fares.map((f) => (
                        <tr key={f.key}>
                          <th scope="row" className="px-4 py-3.5 font-normal">
                            {f.a} – {f.b}
                          </th>
                          <td className="px-4 py-3.5 text-right tabular-nums">{formatINR(f.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="meta mt-3">
                  Same fare in both directions. Fares include {net.settings.gstRate}% GST.
                  {extras.map((note) => ` ${note}`)}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
