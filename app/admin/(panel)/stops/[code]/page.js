import Link from "next/link";
import { notFound } from "next/navigation";
import { getStop } from "@/lib/trips";
import { bookingCountForStop, loadNetwork, plural, timingsForStop } from "@/app/admin/_lib/network-admin";
import { PageHeader, Section } from "@/components/admin/ui";
import { BackLink, NetworkNotice } from "@/components/admin/network/parts";
import { StopForm } from "@/components/admin/network/stop-form";
import { DeleteForm } from "@/components/admin/network/delete-form";
import { deleteStopAction, saveStopAction } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { code } = await params;
  return { title: `Stop ${String(code).toUpperCase()}` };
}

function TimingLinks({ timings }) {
  return timings.map((s, i) => (
    <span key={s.code}>
      {i > 0 ? (i === timings.length - 1 ? " and " : ", ") : null}
      <Link href={`/admin/timings/${s.code}`} className="link">
        {s.code}
      </Link>
    </span>
  ));
}

export default async function EditStopPage({ params }) {
  const { code: raw } = await params;
  const code = String(raw).toUpperCase();
  const { state, net } = await loadNetwork();
  if (state !== "ready") {
    return (
      <>
        <BackLink href="/admin/stops">All stops</BackLink>
        <PageHeader title={`Stop ${code}`} />
        <NetworkNotice state={state} />
      </>
    );
  }

  const stop = /^[A-Z]{2,5}$/.test(code) ? getStop(net, code) : null;
  if (!stop) notFound();
  const timings = timingsForStop(net, stop.code);
  const bookings = timings.length ? 0 : await bookingCountForStop(stop.code);

  return (
    <>
      <BackLink href="/admin/stops">All stops</BackLink>
      <PageHeader
        title={stop.name}
        description={`Code ${stop.code} · ${timings.length ? `on ${plural(timings.length, "timing")}` : "on no timing"}`}
      />

      <StopForm
        action={saveStopAction}
        editing={stop.code}
        initial={{
          code: stop.code,
          name: stop.name,
          lat: stop.lat == null ? "" : String(stop.lat),
          lng: stop.lng == null ? "" : String(stop.lng),
          sort: String(stop.sort ?? 0),
          active: stop.active,
        }}
      />

      <Section id="delete" title="Delete stop">
        {timings.length ? (
          <p className="max-w-2xl">
            {stop.name} is on {timings.length === 1 ? "timing" : "timings"} <TimingLinks timings={timings} />, so it cannot
            be deleted. Remove it from {timings.length === 1 ? "that timing" : "those timings"} first.
          </p>
        ) : bookings ? (
          <p className="max-w-2xl">
            {stop.name} has {plural(bookings, "booking")}, so it cannot be deleted. Deactivate it instead.
          </p>
        ) : (
          <DeleteForm
            action={deleteStopAction}
            code={stop.code}
            buttonLabel="Delete stop"
            question={`Delete ${stop.name} (${stop.code}) and its fares?`}
          />
        )}
      </Section>
    </>
  );
}
