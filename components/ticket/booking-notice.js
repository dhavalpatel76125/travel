// Server components only (DbErrorNotice reads the support phone from the live settings).
import Link from "next/link";
import { expiredText } from "./booking-utils";
import { loadContact } from "./load-booking";

/** A page-level message: one h1, a short explanation and next steps. */
export function BookingNotice({ title, children, actions }) {
  return (
    <section className="wrap py-14 md:py-24">
      <div className="max-w-2xl">
        <h1 className="h2">{title}</h1>
        <div className="mt-5 space-y-3 text-[17px] text-muted">{children}</div>
        {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
      </div>
    </section>
  );
}

export function ExpiredNotice({ pnr, holdMinutes }) {
  return (
    <BookingNotice
      title="Booking expired"
      actions={
        <Link href="/#book" className="btn btn-primary btn-lg">
          Book a berth
        </Link>
      }
    >
      <p>{expiredText(holdMinutes)}</p>
      {pnr ? <p className="meta">PNR {pnr}</p> : null}
    </BookingNotice>
  );
}

export async function DbErrorNotice({ error }) {
  const { phone, phoneHref } = await loadContact();
  return (
    <BookingNotice
      title="Bookings cannot be loaded right now"
      actions={
        <a href={phoneHref} className="btn btn-secondary btn-lg">
          Call {phone}
        </a>
      }
    >
      <p>
        Try again in a few minutes. To check or change a booking now, call or WhatsApp {phone}, 24 hours a day.
      </p>
      {error === "not_configured" ? (
        <p className="meta">Database not connected: set SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.</p>
      ) : null}
    </BookingNotice>
  );
}

export function PnrNotFound() {
  return (
    <BookingNotice
      title="No booking with this PNR"
      actions={
        <>
          <Link href="/manage" className="btn btn-primary btn-lg">
            Find your booking
          </Link>
          <Link href="/#book" className="btn btn-secondary btn-lg">
            Book a berth
          </Link>
        </>
      }
    >
      <p>
        Check the PNR on your ticket or WhatsApp message. It starts with LD and has 8 characters, for example
        LD3F9A1C.
      </p>
    </BookingNotice>
  );
}
