import Link from "next/link";
import { notFound } from "next/navigation";
import { capacity, getBus } from "@/lib/trips";
import { futureBookingCounts, listText, loadNetwork, plural, timingsForBus } from "@/app/admin/_lib/network-admin";
import { PageHeader, Section } from "@/components/admin/ui";
import { BackLink, NetworkNotice } from "@/components/admin/network/parts";
import { BusForm } from "@/components/admin/network/bus-form";
import { DeleteForm } from "@/components/admin/network/delete-form";
import { deleteBusAction, saveBusAction } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { code } = await params;
  return { title: `Bus ${String(code).toUpperCase()}` };
}

export default async function EditBusPage({ params }) {
  const { code: raw } = await params;
  const code = String(raw).toUpperCase();
  const { state, net } = await loadNetwork();
  if (state !== "ready") {
    return (
      <>
        <BackLink href="/admin/buses">All buses</BackLink>
        <PageHeader title={`Bus ${code}`} />
        <NetworkNotice state={state} />
      </>
    );
  }

  const bus = getBus(net, code);
  if (!bus) notFound();
  const timings = timingsForBus(net, bus.code);
  const counts = await futureBookingCounts(timings.map((s) => s.code));
  const future = Object.values(counts).reduce((n, c) => n + c, 0);

  const facts = [`Code ${bus.code}`, `${capacity(bus)} berths for sale`];
  facts.push(timings.length ? `runs ${listText(timings.map((s) => s.code))}` : "no timings yet");
  if (future) facts.push(plural(future, "future booking"));

  return (
    <>
      <BackLink href="/admin/buses">All buses</BackLink>
      <PageHeader title={bus.name} description={facts.join(" · ")} />
      {future ? (
        <p className="meta -mt-4 mb-6 max-w-3xl">
          Berths booked on a future trip cannot be removed or marked not for sale until those bookings are cancelled or
          moved.
        </p>
      ) : null}

      <BusForm
        action={saveBusAction}
        editing={bus.code}
        initial={{
          code: bus.code,
          name: bus.name,
          model: bus.model,
          reg_no: bus.reg_no ?? "",
          layout: bus.layout,
          lower_rows: bus.lower_rows,
          upper_rows: bus.upper_rows,
          lower_extra: String(bus.lower_extra),
          active: bus.active,
          blocked: bus.blocked,
        }}
      />

      <Section id="delete" title="Delete bus">
        {timings.length ? (
          <p className="max-w-2xl">
            {bus.name} is used by {timings.length === 1 ? "timing" : "timings"}{" "}
            {timings.map((s, i) => (
              <span key={s.code}>
                {i > 0 ? (i === timings.length - 1 ? " and " : ", ") : null}
                <Link href={`/admin/timings/${s.code}`} className="link">
                  {s.code}
                </Link>
              </span>
            ))}
            , so it cannot be deleted. Deactivate it instead.
          </p>
        ) : (
          <DeleteForm
            action={deleteBusAction}
            code={bus.code}
            buttonLabel="Delete bus"
            question={`Delete ${bus.name} (${bus.code})?`}
          />
        )}
      </Section>
    </>
  );
}
