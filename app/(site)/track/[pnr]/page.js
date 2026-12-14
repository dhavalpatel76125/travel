import Link from "next/link";
import { notFound } from "next/navigation";
import { loadBookingAndNetwork } from "@/components/ticket/load-booking";
import { bookingTrip, istDate, istTime, normalizePnr } from "@/components/ticket/booking-utils";
import { BookingNotice, DbErrorNotice, ExpiredNotice } from "@/components/ticket/booking-notice";
import { BusTracker } from "@/components/track/bus-tracker";
import { contact, getStop, isTime, stopName } from "@/lib/trips";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { pnr } = await params;
  return {
    title: `Track bus ${normalizePnr(pnr) || ""}`.trim(),
    robots: { index: false, follow: false },
  };
}

function holdOver(iso) {
  const t = Date.parse(iso ?? "");
  return Number.isNaN(t) || t <= Date.now();
}

/** The service's stops in order, for the tracker: lat / lng are null when the stop has no coordinates. */
function routeStops(net, service) {
  if (!service.stops.every((s) => isTime(s.time) && Number.isInteger(Number(s.day ?? 0)))) return null;
  return service.stops.map((s) => {
    const stop = getStop(net, s.stop);
    const hasPoint = Number.isFinite(stop?.lat) && Number.isFinite(stop?.lng);
    return {
      code: s.stop,
      name: stopName(net, s.stop),
      lat: hasPoint ? stop.lat : null,
      lng: hasPoint ? stop.lng : null,
      time: s.time,
      day: Number(s.day ?? 0),
    };
  });
}

export default async function TrackBookingPage({ params }) {
  const { pnr: raw } = await params;
  const pnr = normalizePnr(raw);
  if (!pnr) notFound();

  const { booking, net, error } = await loadBookingAndNetwork(pnr);
  if (error) return <DbErrorNotice error={error} />;
  if (!booking) notFound();

  if (booking.status === "expired" || (booking.status === "pending" && holdOver(booking.hold_until))) {
    return <ExpiredNotice pnr={pnr} holdMinutes={net.settings.holdMinutes} />;
  }
  if (booking.status === "pending") {
    return (
      <BookingNotice
        title="Booking not paid yet"
        actions={
          <Link href={`/pay/${pnr}`} className="btn btn-primary btn-lg">
            Pay for your booking
          </Link>
        }
      >
        <p>Booking {pnr} is not paid yet. Tracking starts once the berths are paid for.</p>
      </BookingNotice>
    );
  }
  if (booking.status === "cancelled") {
    return (
      <BookingNotice
        title="Booking cancelled"
        actions={
          <>
            <Link href={`/ticket/${pnr}`} className="btn btn-secondary btn-lg">
              View ticket
            </Link>
            <Link href="/#book" className="btn btn-primary btn-lg">
              Book a berth
            </Link>
          </>
        }
      >
        <p>Booking {pnr} was cancelled, so there is no bus to track.</p>
      </BookingNotice>
    );
  }

  const support = contact(net);
  const trip = bookingTrip(net, booking);
  const stops = trip.timed ? routeStops(net, trip.service) : null;
  if (!stops) {
    return (
      <BookingNotice
        title="Track your bus"
        actions={
          <>
            <a href={support.phoneHref} className="btn btn-primary btn-lg">
              Call {support.phone}
            </a>
            <Link href={`/ticket/${pnr}`} className="btn btn-secondary btn-lg">
              View ticket
            </Link>
          </>
        }
      >
        <p>Tracking is not available for this booking. Call {support.phone}.</p>
      </BookingNotice>
    );
  }

  return (
    <div className="wrap py-10 md:py-16">
      <p className="meta">PNR {pnr}</p>
      <h1 className="h2 mt-2">Track your bus</h1>
      <p className="lead mt-4 max-w-3xl text-muted">
        {booking.service_code} · {trip.coach || "Volvo AC sleeper"}. You board at{" "}
        <span className="text-ink">{trip.fromName}</span> at{" "}
        <span className="text-ink">
          {istTime(trip.boardAt)} on {istDate(trip.boardAt)}
        </span>{" "}
        and get off at <span className="text-ink">{trip.toName}</span> at{" "}
        <span className="text-ink">
          {istTime(trip.arriveAt)} on {istDate(trip.arriveAt)}
        </span>
        .
      </p>

      <div className="mt-8">
        <BusTracker
          stops={stops}
          tripDate={booking.trip_date}
          fromStop={booking.from_stop}
          toStop={booking.to_stop}
        />
      </div>

      <div className="mt-8 max-w-3xl border-t border-line pt-6">
        <p className="meta">
          Live GPS connects when the coaches get trackers. Until then the position comes from the timetable.
        </p>
        <div className="mt-4 grid gap-3 sm:flex sm:flex-wrap">
          <a href={support.phoneHref} className="btn btn-secondary h-auto min-h-11 py-2.5 text-center whitespace-normal">
            Call the coach staff: {support.phone}
          </a>
          <Link href={`/ticket/${pnr}`} className="btn btn-secondary">
            View ticket
          </Link>
        </div>
      </div>
    </div>
  );
}
