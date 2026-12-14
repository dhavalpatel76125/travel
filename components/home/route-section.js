/* eslint-disable @next/next/no-img-element */
import { activeStops, formatTime, stopName } from "@/lib/trips";
import { daysAt, daysLabel, liveServices, numberWord, visibleStops } from "@/components/booking/trip-params";
import { Timeline } from "@/components/ui/timeline";
import { cn } from "@/lib/utils";

// Photographs exist only for these stops; any other stop shows its times on their own.
const PHOTOS = {
  RJT: { file: "rajkot", alt: "Rooftops of Rajkot seen from above" },
  AMD: { file: "ahmedabad", alt: "Sabarmati riverfront and bridge in Ahmedabad" },
  BRC: { file: "vadodara", alt: "Laxmi Vilas Palace in Vadodara", position: "object-top" },
  STV: { file: "surat", alt: "Tapi riverfront promenade in Surat" },
};

const SHIFT = { day: "Day", night: "Night" };

/**
 * Times at one stop, grouped by direction: departures "Towards {last stop}",
 * and where a service ends, its arrivals ("Arrives from {first stop}").
 * Only active stops count, so a service's ends are its first and last active stops.
 */
function timesAt(net, code, order) {
  const groups = [];
  for (const service of liveServices(net)) {
    const calls = visibleStops(net, service);
    const i = calls.findIndex((s) => s.stop === code);
    if (i === -1) continue;
    const first = calls[0].stop;
    const last = calls[calls.length - 1].stop;
    const arrives = i === calls.length - 1;
    const label = arrives ? `Arrives from ${stopName(net, first)}` : `Towards ${stopName(net, last)}`;
    let group = groups.find((g) => g.label === label);
    if (!group) {
      group = { label, arrives, forward: order.indexOf(last) > order.indexOf(first), rows: [] };
      groups.push(group);
    }
    const days = daysLabel(daysAt(service, code));
    group.rows.push({ service: service.code, time: calls[i].time, shift: service.shift, days: days === "Daily" ? "" : days });
  }
  for (const g of groups) {
    g.rows.sort((a, b) => (a.shift === b.shift ? a.time.localeCompare(b.time) : a.shift === "day" ? -1 : 1));
  }
  // Departures before arrivals; along the stop order before against it.
  return groups.sort((a, b) => a.arrives - b.arrives || b.forward - a.forward);
}

function StopEntry({ net, code, order }) {
  const photo = PHOTOS[code];
  const groups = timesAt(net, code, order);
  const times =
    groups.length === 0 ? (
      <p className="text-muted">No coach stops here at the moment.</p>
    ) : (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] content-start gap-x-5 gap-y-6">
        {groups.map((group) => (
          <div key={group.label}>
            <h4 className="text-[14px] font-medium text-muted">{group.label}</h4>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {group.rows.map((row) => (
                <li key={row.service} className="py-2.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[18px] tabular-nums">{formatTime(row.time)}</span>
                    <span className="text-[14px] text-muted">{SHIFT[row.shift] ?? ""}</span>
                  </div>
                  {row.days && <p className="mt-0.5 text-[14px] text-muted">{row.days}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );

  if (!photo) return times;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
      <div className="photo-frame aspect-[16/10] rounded-md bg-surface">
        <img
          src={`/img/${photo.file}.webp`}
          srcSet={`/img/${photo.file}-500.webp 500w, /img/${photo.file}-960.webp 960w, /img/${photo.file}.webp 1280w`}
          sizes="(min-width: 1280px) 440px, (min-width: 1024px) 34vw, (min-width: 768px) calc(100vw - 344px), calc(100vw - 96px)"
          width="1280"
          height="800"
          loading="lazy"
          decoding="async"
          alt={photo.alt}
          className={cn("h-full w-full object-cover", photo.position)}
        />
      </div>
      {times}
    </div>
  );
}

function heading(stops) {
  if (stops.length >= 2) {
    return `${numberWord(stops.length)} stops between ${stops[0].name} and ${stops[stops.length - 1].name}`;
  }
  if (stops.length === 1) return `Our stop in ${stops[0].name}`;
  return "Stops and timings";
}

function lead(net, stops) {
  if (stops.length === 0) return "Timings are not published at the moment.";
  const services = liveServices(net);
  const everyStop = services.length > 0 && services.every((s) => visibleStops(net, s).length === stops.length);
  if (everyStop && stops.length >= 2) {
    const all = stops.length === 2 ? "both" : `all ${numberWord(stops.length).toLowerCase()}`;
    return `Every coach stops in ${all} cities, so you can board at any stop and get off at any stop after it.`;
  }
  return "Board at any stop and get off at any later stop on the same coach. The times below show which coaches stop where.";
}

export function RouteSection({ net }) {
  const stops = activeStops(net);
  const order = stops.map((s) => s.code);
  const data = stops.map((s) => ({ id: s.code, title: s.name, content: <StopEntry net={net} code={s.code} order={order} /> }));
  return (
    <section id="route" aria-labelledby="route-title" className="py-20 lg:py-24">
      <div className="wrap">
        <h2 id="route-title" className="h2 max-w-3xl">
          {heading(stops)}
        </h2>
        <p className="lead mt-5 max-w-2xl text-muted">{lead(net, stops)}</p>
        {data.length > 0 && <Timeline data={data} className="mt-12 lg:mt-14" />}
      </div>
    </section>
  );
}
