import { activeStops, fareFor, formatINR } from "@/lib/trips";
import { coachModel, listNames, liveServices, validFare } from "@/components/booking/trip-params";
import { SearchForm } from "./search-form";

/** Lowest fare between two active stops, or null when there is none. */
function lowestFare(net, stops) {
  let low = null;
  stops.forEach((a, i) => {
    for (const b of stops.slice(i + 1)) {
      const fare = fareFor(net, a.code, b.code);
      if (validFare(fare) && (low === null || fare < low)) low = fare;
    }
  });
  return low;
}

/** "Day and night coaches" / "Night coaches" / "Day coaches" / "Coaches", from the services that run. */
function coachesWord(net) {
  const shifts = new Set(liveServices(net).map((s) => s.shift));
  if (shifts.has("day") && shifts.has("night")) return "Day and night coaches";
  if (shifts.has("night")) return "Night coaches";
  if (shifts.has("day")) return "Day coaches";
  return "Coaches";
}

export function Hero({ net }) {
  const stops = activeStops(net);
  const low = lowestFare(net, stops);
  const first = stops[0];
  const last = stops[stops.length - 1];
  const route = stops.length >= 2 ? `, ${first.name} to ${last.name}` : "";
  const searchStops = stops.map(({ code, name }) => ({ code, name }));

  return (
    <section
      aria-labelledby="hero-title"
      className="relative lg:flex lg:h-[calc(100svh-72px)] lg:min-h-[640px] lg:items-center"
    >
      <picture>
        <source media="(max-width: 639px)" srcSet="/img/expressway-780x975.webp" />
        <img
          src="/img/expressway.webp"
          srcSet="/img/expressway-500.webp 500w, /img/expressway-960.webp 960w, /img/expressway-1280.webp 1280w, /img/expressway.webp 1920w"
          sizes="100vw"
          width="1920"
          height="960"
          fetchPriority="high"
          alt="The Ahmedabad–Vadodara expressway, with blue direction signs over the road"
          className="block h-[min(56vw,46svh)] w-full object-cover lg:absolute lg:inset-0 lg:h-full"
        />
      </picture>

      <div className="wrap relative">
        <div className="enter pb-16 pt-8 sm:pt-10 lg:w-[560px] lg:rounded-lg lg:bg-bg lg:p-12 xl:w-1/2">
          <h1 id="hero-title" className="h1 lg:text-[52px] xl:text-[60px]">
            {coachModel(net)} bus{route}
          </h1>
          <p className="lead mt-5 text-muted">
            {stops.length > 0 && <>{coachesWord(net)} stop at {listNames(stops.map((s) => s.name))}. </>}
            {low !== null ? (
              <>Berths from {formatINR(low)}, paid by UPI, with the ticket sent on WhatsApp.</>
            ) : (
              <>Berths are paid by UPI, with the ticket sent on WhatsApp.</>
            )}
          </p>
          <SearchForm
            className="mt-8"
            stops={searchStops}
            daysAhead={Number(net.settings.bookingDaysAhead) || 0}
            defaultFrom={first?.code ?? ""}
            defaultTo={last?.code ?? ""}
          />
        </div>
      </div>
    </section>
  );
}
