import Link from "next/link";
import { activeStops, contact, formatTime, istInstant, runsOn, stopName, todayIST } from "@/lib/trips";
import { liveServices, visibleStops } from "@/components/booking/trip-params";

/** The next coach to leave its first stop today (India time) that has not left yet, or null. */
function nextDeparture(net) {
  const today = todayIST();
  const now = Date.now();
  let best = null;
  for (const service of liveServices(net)) {
    if (!runsOn(service, today)) continue;
    const calls = visibleStops(net, service);
    const first = calls[0];
    const last = calls[calls.length - 1];
    const at = istInstant(today, first.time, first.day ?? 0).getTime();
    if (at <= now) continue;
    if (!best || at < best.at) best = { service, first, last, at };
  }
  return best;
}

export function CloseSection({ net }) {
  const { phone, phoneHref } = contact(net);
  const next = nextDeparture(net);
  const stops = activeStops(net);

  let title;
  let line = null;
  if (next) {
    const night = next.service.shift === "night";
    title = `Berths for ${night ? "tonight's" : "today's"} coach to ${stopName(net, next.last.stop)}`;
    line = `The ${night ? "night" : "day"} coach leaves ${stopName(net, next.first.stop)} at ${formatTime(next.first.time)} and reaches ${stopName(net, next.last.stop)} at ${formatTime(next.last.time)}.`;
  } else if (stops.length >= 2) {
    title = `Book a berth between ${stops[0].name} and ${stops[stops.length - 1].name}`;
    line = "Choose your stops and travel date to see the coaches and the berths left.";
  } else {
    title = "Book a berth";
  }

  return (
    <section aria-labelledby="close-title" className="border-t border-line bg-paper py-20 lg:py-28">
      <div className="wrap grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8">
        <div className="lg:col-span-7">
          <h2 id="close-title" className="h2">
            {title}
          </h2>
          {line && <p className="lead mt-5 text-muted">{line}</p>}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
          <Link href="/#book" className="btn btn-primary btn-lg">
            Book a berth
          </Link>
          <a href={phoneHref} className="btn btn-secondary btn-lg">
            Call {phone}
          </a>
        </div>
      </div>
    </section>
  );
}
