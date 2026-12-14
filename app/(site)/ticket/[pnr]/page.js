import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { loadBookingAndNetwork } from "@/components/ticket/load-booking";
import {
  STATUS_PILL,
  berthList,
  bookingTrip,
  istDate,
  istDateTime,
  istTime,
  maskPhone,
  normalizePhone,
  normalizePnr,
  passengerRows,
  tripDateLabel,
} from "@/components/ticket/booking-utils";
import { DbErrorNotice, ExpiredNotice } from "@/components/ticket/booking-notice";
import { PrintButton } from "@/components/ticket/print-button";
import { BRAND } from "@/lib/config";
import { contact, formatDuration, formatINR } from "@/lib/trips";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { pnr } = await params;
  return {
    title: `Ticket ${normalizePnr(pnr) || ""}`.trim(),
    robots: { index: false, follow: false },
  };
}

async function siteOrigin() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? BRAND.domain).split(",")[0].trim();
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${host}`;
}

function whatsappHref(booking, trip, ticketUrl) {
  const text = [
    `${BRAND.name} e-ticket`,
    `PNR: ${booking.pnr}`,
    `${trip.fromName} to ${trip.toName}, ${booking.service_code}`,
    trip.timed
      ? `Boarding: ${istDateTime(trip.boardAt)} at ${trip.fromName}`
      : `Service date: ${tripDateLabel(booking.trip_date)}, boarding at ${trip.fromName}`,
    `Berths: ${berthList(booking)}`,
    `Ticket: ${ticketUrl}`,
  ].join("\n");
  const phone = normalizePhone(booking.phone);
  const to = phone.length === 10 ? `91${phone}` : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

function Detail({ label, children }) {
  return (
    <div>
      <dt className="meta">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}

export default async function TicketPage({ params }) {
  const { pnr: raw } = await params;
  const pnr = normalizePnr(raw);
  if (!pnr) notFound();

  const { booking, net, error } = await loadBookingAndNetwork(pnr);
  if (error) return <DbErrorNotice error={error} />;
  if (!booking) notFound();

  if (booking.status === "pending") redirect(`/pay/${pnr}`);
  if (booking.status === "expired") return <ExpiredNotice pnr={pnr} holdMinutes={net.settings.holdMinutes} />;

  // Ticket details come from the booking row; the network only adds the bus and the times.
  const trip = bookingTrip(net, booking);
  const support = contact(net);
  const cancelled = booking.status === "cancelled";
  const confirmed = booking.status === "confirmed";
  const pill = STATUS_PILL[booking.status] ?? STATUS_PILL.confirmed;
  const canCancel = confirmed && trip.upcoming;
  const ticketUrl = `${await siteOrigin()}/ticket/${pnr}`;
  const passengers = passengerRows(booking);
  const refund = Number(booking.refund_amount ?? 0);

  return (
    <div className="wrap py-10 md:py-16 print:py-0">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="h2">Ticket {pnr}</h1>
          <span className={`pill ${pill.className}`}>{pill.label}</span>
        </div>
        <p className="meta mt-2">
          E-ticket from {BRAND.name} ({BRAND.legalName})
        </p>

        <div className="no-print mt-6 grid gap-3 sm:flex sm:flex-wrap">
          <PrintButton className="btn btn-primary">Download ticket</PrintButton>
          <a
            href={whatsappHref(booking, trip, ticketUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            Send on WhatsApp
          </a>
          {confirmed ? (
            <Link href={`/track/${pnr}`} className="btn btn-secondary">
              Track your bus
            </Link>
          ) : (
            <Link href="/#book" className="btn btn-secondary">
              Book a berth
            </Link>
          )}
          {canCancel ? (
            <Link href={`/manage?pnr=${pnr}`} className="btn btn-danger">
              Cancel booking
            </Link>
          ) : null}
        </div>
        <p className="meta no-print mt-3">Download ticket opens the print window. Choose Save as PDF to keep a copy.</p>

        <article aria-label={`E-ticket ${pnr}`} className="card mt-8 break-inside-avoid print:mt-4">
          {cancelled ? (
            <div className="rounded-t-md border-b border-line bg-danger-soft px-5 py-4 text-danger sm:px-7">
              <p className="font-medium">
                Cancelled{booking.cancelled_at ? ` on ${istDateTime(booking.cancelled_at)}` : ""}.
              </p>
              <p className="mt-1 text-[15px]">
                {refund > 0
                  ? `Refund ${formatINR(refund)}. Refunds reach the UPI account in 5–7 working days.`
                  : "No refund was due for this cancellation."}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-6 sm:px-7">
            <div>
              <p className="font-medium">{BRAND.name}</p>
              <p className="meta">
                {booking.service_code} · {trip.coach || "Volvo AC sleeper"}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="meta">PNR</p>
              <p className="text-[20px] font-medium tracking-[0.04em]">{pnr}</p>
            </div>
          </div>

          <div className="grid gap-5 px-5 py-6 sm:grid-cols-[1fr_auto_1fr] sm:items-end sm:px-7">
            <div>
              <p className="meta">From</p>
              <p className="text-[26px] font-medium leading-tight tracking-[-0.02em]">{trip.fromName}</p>
              {trip.timed ? (
                <p className="mt-1">
                  <span className="font-medium">{istTime(trip.boardAt)}</span>
                  <span className="text-muted">, {istDate(trip.boardAt, true)}</span>
                </p>
              ) : (
                <p className="mt-1 text-muted">Service date {tripDateLabel(booking.trip_date)}</p>
              )}
            </div>
            {trip.timed ? (
              <p className="meta sm:pb-1 sm:text-center">{formatDuration(trip.minutes)}</p>
            ) : (
              <span aria-hidden="true" className="hidden sm:block" />
            )}
            <div className="sm:text-right">
              <p className="meta">To</p>
              <p className="text-[26px] font-medium leading-tight tracking-[-0.02em]">{trip.toName}</p>
              {trip.timed ? (
                <p className="mt-1">
                  <span className="font-medium">{istTime(trip.arriveAt)}</span>
                  <span className="text-muted">, {istDate(trip.arriveAt, true)}</span>
                </p>
              ) : null}
            </div>
          </div>
          {!trip.timed ? (
            <p className="meta px-5 pb-6 sm:px-7">
              The timetable of this service has changed since you booked. Call or WhatsApp {support.phone} for the
              boarding time.
            </p>
          ) : null}

          <div className="border-t border-dashed border-line-strong" />

          <div className="px-5 py-6 sm:px-7">
            <div className="relative -mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
              <table className="w-full text-left text-[15px]">
                <caption className="sr-only">Berths and passengers</caption>
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-4 font-medium text-muted">
                      Berth
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium text-muted">
                      Passenger
                    </th>
                    <th scope="col" className="hidden py-2 pr-4 font-medium text-muted sm:table-cell">
                      Age
                    </th>
                    <th scope="col" className="hidden py-2 font-medium text-muted sm:table-cell">
                      Gender
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {passengers.map((p) => (
                    <tr key={p.seat || p.name} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-4 font-medium whitespace-nowrap">{p.berth}</td>
                      <td className="py-2.5 pr-4">
                        {p.name}
                        <span className="block text-[14px] text-muted sm:hidden">
                          {p.age} · {p.gender}
                        </span>
                      </td>
                      <td className="hidden py-2.5 pr-4 tabular-nums sm:table-cell">{p.age}</td>
                      <td className="hidden py-2.5 sm:table-cell">{p.gender}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-3">
              <Detail label={booking.paid_at ? "Total paid" : "Total"}>{formatINR(booking.amount)}</Detail>
              <Detail label="Payment reference">{booking.payment_ref || "Not paid"}</Detail>
              <Detail label="Booked at">{istDateTime(booking.created_at)}</Detail>
              <Detail label="Contact phone">
                <span className="tabular-nums">{maskPhone(booking.phone)}</span>
              </Detail>
            </dl>
          </div>

          <div className="border-t border-line px-5 py-4 sm:px-7">
            <p className="text-[15px]">
              Call or WhatsApp{" "}
              <a href={support.phoneHref} className="link font-medium">
                {support.phone}
              </a>
              , 24 hours a day.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
