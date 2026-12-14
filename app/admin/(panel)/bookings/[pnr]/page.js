import Link from "next/link";
import { notFound } from "next/navigation";
import { getBooking, isDbConfigured } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import { formatDate, getService, refundFor, seatLabel, stopIndex, stopInstant, stopName } from "@/lib/trips";
import { cancelBookingAction } from "@/app/admin/_lib/actions";
import { coachLabel, formatDateTimeIST, genderLabel, inr, timingFlag } from "@/app/admin/_lib/format";
import { DbNotice, PageHeader, Section, StatusPill, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { CancelForm } from "@/components/admin/cancel-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { pnr } = await params;
  return { title: `Booking ${String(pnr).toUpperCase()}` };
}

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 border-b border-line py-2.5 last:border-b-0 sm:grid-cols-[180px_1fr]">
      <dt className="text-[14px] font-medium text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function BookingPage({ params }) {
  const { pnr } = await params;
  const code = String(pnr).toUpperCase();
  if (!isDbConfigured()) {
    return (
      <>
        <PageHeader title={`Booking ${code}`} />
        <DbNotice />
      </>
    );
  }

  const [b, net] = await Promise.all([getBooking(code), getNetwork()]);
  if (!b) notFound();

  // The timing may have been changed or deleted since the booking: use it only where it still fits.
  const service = getService(net, b.service_code);
  const flag = timingFlag(net, service);
  const at = (stop) => (service && stopIndex(service, stop) !== -1 ? stopInstant(service, b.trip_date, stop) : null);
  const boardAt = at(b.from_stop);
  const arriveAt = at(b.to_stop);
  const refund = refundFor(net, b);

  const timeline = [{ label: "Booked", at: b.created_at, note: "Berths held while the passenger paid" }];
  if (b.status === "pending" && b.hold_until) timeline.push({ label: "Hold ends", at: b.hold_until, note: "Unpaid berths are released after this" });
  if (b.paid_at) timeline.push({ label: "Paid", at: b.paid_at, note: b.payment_ref ? `Payment reference ${b.payment_ref}` : null });
  if (b.status === "expired") timeline.push({ label: "Expired", at: null, note: "Not paid in time. The berths were released." });
  if (b.cancelled_at) {
    timeline.push({
      label: "Cancelled",
      at: b.cancelled_at,
      note: `Refund ${inr(b.refund_amount ?? 0)} of ${inr(b.amount)}. The berths were released.`,
    });
  }

  let hint;
  if (!boardAt) {
    hint = "This timing was changed or deleted, so there is no boarding time to apply the refund rule to. Enter the amount yourself.";
  } else if (refund.hoursLeft <= 0) {
    hint = "The passenger's boarding time has passed, so the refund rule gives nothing. You can still enter an amount.";
  } else {
    const hours = Math.floor(refund.hoursLeft);
    hint = `Boarding is ${hours} ${hours === 1 ? "hour" : "hours"} away, so the refund rule gives ${refund.percent}%. Maximum ${inr(b.amount)}.`;
  }

  return (
    <>
      <p className="no-print mb-4 text-[14px]">
        <Link href="/admin/bookings" className="link inline-flex min-h-11 items-center">
          All bookings
        </Link>
      </p>
      <PageHeader
        title={`Booking ${b.pnr}`}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusPill status={b.status} />
            <span>
              {stopName(net, b.from_stop)} to {stopName(net, b.to_stop)}, {formatDate(b.trip_date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
            </span>
          </span>
        }
        actions={
          <Link href={`/admin/trips?date=${b.trip_date}&service=${b.service_code}`} className="btn btn-secondary">
            Open berth chart
          </Link>
        }
      />

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <Section id="trip" title="Trip">
            <dl className="card px-4 py-1.5">
              <Row label="Timing">
                {b.service_code}
                {service ? `, ${coachLabel(net, service.bus_code)}, ${service.shift === "night" ? "night" : "day"} service` : ""}
                {flag ? <span className="text-muted"> (timing {flag})</span> : null}
              </Row>
              <Row label="Trip date">{formatDate(b.trip_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</Row>
              <Row label="Boards at">
                {stopName(net, b.from_stop)}
                {boardAt ? `, ${formatDateTimeIST(boardAt)}` : ""}
              </Row>
              <Row label="Gets off at">
                {stopName(net, b.to_stop)}
                {arriveAt ? `, ${formatDateTimeIST(arriveAt)}` : ""}
              </Row>
              <Row label="Berths">{(b.seats ?? []).map(seatLabel).join(", ")}</Row>
              <Row label="Amount">
                <span className="tabular-nums">{inr(b.amount)}</span>
              </Row>
              <Row label="Phone">
                <a href={`tel:+91${b.phone}`} className="link -my-2 inline-block py-2 tabular-nums">
                  {b.phone}
                </a>
              </Row>
              <Row label="Email">{b.email || <span className="text-muted">Not given</span>}</Row>
            </dl>
          </Section>

          <Section id="passengers" title="Passengers">
            <TableWrap label="Passengers">
              <Table className="min-w-[480px]">
                <thead>
                  <tr>
                    <Th>Berth</Th>
                    <Th>Name</Th>
                    <Th num>Age</Th>
                    <Th>Gender</Th>
                  </tr>
                </thead>
                <tbody>
                  {(b.passengers ?? []).map((p, i) => (
                    <tr key={`${p.seat}-${i}`}>
                      <Td className="whitespace-nowrap font-medium">{p.seat}</Td>
                      <Td>{p.name}</Td>
                      <Td num>{p.age}</Td>
                      <Td>{genderLabel(p.gender)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          </Section>
        </div>

        <div className="min-w-0">
          <Section id="timeline" title="Timeline">
            <ol className="card px-4 py-1.5">
              {timeline.map((t) => (
                <li key={t.label} className="border-b border-line py-3 last:border-b-0">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-medium">{t.label}</span>
                    {t.at ? <span className="meta tabular-nums">{formatDateTimeIST(t.at)}</span> : null}
                  </p>
                  {t.note ? <p className="meta mt-0.5">{t.note}</p> : null}
                </li>
              ))}
            </ol>
          </Section>

          {b.status === "confirmed" ? (
            <Section id="cancel" title="Cancel booking" description="The berths become free to book again.">
              <div className="card p-4 sm:p-5">
                <CancelForm action={cancelBookingAction} pnr={b.pnr} amount={b.amount} defaultRefund={refund.amount} hint={hint} />
              </div>
            </Section>
          ) : null}
        </div>
      </div>
    </>
  );
}
