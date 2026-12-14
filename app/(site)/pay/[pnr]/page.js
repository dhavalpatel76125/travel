import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadBookingAndNetwork } from "@/components/ticket/load-booking";
import { bookingSummary, normalizePnr } from "@/components/ticket/booking-utils";
import { BookingNotice, DbErrorNotice, ExpiredNotice } from "@/components/ticket/booking-notice";
import { JourneySummary } from "@/components/ticket/journey-summary";
import { contact } from "@/lib/trips";
import { PayPanel } from "./pay-panel";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pay for your booking",
  robots: { index: false, follow: false },
};

function secondsUntil(iso) {
  const t = Date.parse(iso ?? "");
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((t - Date.now()) / 1000));
}

export default async function PayPage({ params }) {
  const { pnr: raw } = await params;
  const pnr = normalizePnr(raw);
  if (!pnr) notFound();

  const { booking, net, error } = await loadBookingAndNetwork(pnr);
  if (error) return <DbErrorNotice error={error} />;
  if (!booking) notFound();
  const { phone } = contact(net);
  const holdMinutes = net.settings.holdMinutes;

  if (booking.status === "confirmed") redirect(`/ticket/${pnr}`);

  if (booking.status === "cancelled") {
    return (
      <BookingNotice
        title="Booking cancelled"
        actions={
          <>
            <Link href={`/ticket/${pnr}`} className="btn btn-primary btn-lg">
              View ticket
            </Link>
            <Link href="/#book" className="btn btn-secondary btn-lg">
              Book a berth
            </Link>
          </>
        }
      >
        <p>Booking {pnr} was cancelled, so it cannot be paid.</p>
      </BookingNotice>
    );
  }

  const secondsLeft = secondsUntil(booking.hold_until);
  if (booking.status !== "pending" || secondsLeft <= 0) return <ExpiredNotice pnr={pnr} holdMinutes={holdMinutes} />;

  const summary = bookingSummary(net, booking);
  if (!summary.timed) {
    return (
      <BookingNotice title="This booking cannot be paid online">
        <p>
          Booking {pnr} is for a service whose timetable has changed since you booked. Call or WhatsApp {phone} and
          we will sort it out.
        </p>
      </BookingNotice>
    );
  }

  return (
    <div className="wrap py-10 md:py-16">
      <p className="meta">PNR {pnr}</p>
      <h1 className="h2 mt-2">Pay for your booking</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <section aria-labelledby="journey-heading" className="card p-5 sm:p-7 lg:col-span-7">
          <h2 id="journey-heading" className="h3">
            Your journey
          </h2>
          <div className="mt-4">
            <JourneySummary summary={summary} />
          </div>
        </section>

        <div className="lg:col-span-5 lg:sticky lg:top-[96px]">
          <PayPanel
            pnr={pnr}
            amountLabel={summary.amountLabel}
            holdUntil={booking.hold_until}
            initialSecondsLeft={secondsLeft}
            holdMinutes={holdMinutes}
            phone={phone}
          />
        </div>
      </div>
    </div>
  );
}
