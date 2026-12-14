import { notFound } from "next/navigation";
import { getBus, getService, stopName } from "@/lib/trips";
import { bookingCountForService, futureBookingCounts, loadNetwork, plural } from "@/app/admin/_lib/network-admin";
import { PageHeader, Section } from "@/components/admin/ui";
import { BackLink, NetworkNotice } from "@/components/admin/network/parts";
import { TimingForm } from "@/components/admin/network/timing-form";
import { DeleteForm } from "@/components/admin/network/delete-form";
import { deleteTimingAction, saveTimingAction } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { code } = await params;
  return { title: `Timing ${String(code).toUpperCase()}` };
}

export default async function EditTimingPage({ params }) {
  const { code: raw } = await params;
  const code = String(raw).toUpperCase();
  const { state, net } = await loadNetwork();
  if (state !== "ready") {
    return (
      <>
        <BackLink href="/admin/timings">All timings</BackLink>
        <PageHeader title={`Timing ${code}`} />
        <NetworkNotice state={state} />
      </>
    );
  }

  const service = getService(net, code);
  if (!service) notFound();
  const [counts, everBooked] = await Promise.all([futureBookingCounts([service.code]), bookingCountForService(service.code)]);
  const future = counts[service.code] ?? 0;

  // Active buses and stops, plus any inactive ones this timing already has (so the form shows them).
  const buses = net.buses
    .filter((b) => b.active || b.code === service.bus_code)
    .map(({ code: c, name, active }) => ({ code: c, name, active }));
  const used = new Set(service.stops.map((s) => s.stop));
  const stops = net.stops
    .filter((s) => s.active || used.has(s.code))
    .map(({ code: c, name, active }) => ({ code: c, name, active }));

  const first = service.stops[0].stop;
  const last = service.stops[service.stops.length - 1].stop;
  const bus = getBus(net, service.bus_code);

  return (
    <>
      <BackLink href="/admin/timings">All timings</BackLink>
      <PageHeader
        title={`Timing ${service.code}`}
        description={`${stopName(net, first)} → ${stopName(net, last)} · ${bus?.name ?? service.bus_code} · ${
          future ? `${plural(future, "future booking")} on this timing` : "No future bookings on this timing"
        }`}
      />

      <TimingForm
        action={saveTimingAction}
        editing={service.code}
        buses={buses}
        stops={stops}
        locked={future > 0}
        initial={{
          code: service.code,
          bus_code: service.bus_code,
          shift: service.shift,
          active: service.active,
          days: service.days,
          stops: service.stops,
        }}
      />

      <Section id="delete" title="Delete timing">
        {everBooked ? (
          <p className="max-w-2xl">
            Timing {service.code} has {plural(everBooked, "booking")}, so it cannot be deleted. Deactivate it instead.
          </p>
        ) : (
          <DeleteForm
            action={deleteTimingAction}
            code={service.code}
            buttonLabel="Delete timing"
            question={`Delete timing ${service.code}?`}
          />
        )}
      </Section>
    </>
  );
}
