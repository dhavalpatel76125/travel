import Link from "next/link";
import { loadNetwork } from "@/app/admin/_lib/network-admin";
import { PageHeader } from "@/components/admin/ui";
import { BackLink, NetworkNotice } from "@/components/admin/network/parts";
import { TimingForm } from "@/components/admin/network/timing-form";
import { saveTimingAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add timing" };

export default async function NewTimingPage() {
  const { state, net } = await loadNetwork();
  const header = (
    <>
      <BackLink href="/admin/timings">All timings</BackLink>
      <PageHeader title="Add timing" description="Choose the bus, the days it runs and its stops in travel order." />
    </>
  );
  if (state !== "ready") {
    return (
      <>
        {header}
        <NetworkNotice state={state} />
      </>
    );
  }

  const buses = net.buses.filter((b) => b.active).map(({ code, name, active }) => ({ code, name, active }));
  const stops = net.stops.filter((s) => s.active).map(({ code, name, active }) => ({ code, name, active }));
  if (!buses.length || stops.length < 2) {
    return (
      <>
        {header}
        <div className="card max-w-2xl p-6">
          <p>
            A timing needs an active bus and at least two active stops.{" "}
            {!buses.length ? (
              <Link href="/admin/buses/new" className="link font-medium">
                Add a bus
              </Link>
            ) : (
              <Link href="/admin/stops/new" className="link font-medium">
                Add a stop
              </Link>
            )}{" "}
            first.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <TimingForm
        action={saveTimingAction}
        editing=""
        buses={buses}
        stops={stops}
        locked={false}
        initial={{
          code: "",
          bus_code: buses.length === 1 ? buses[0].code : "",
          shift: "day",
          active: true,
          days: [0, 1, 2, 3, 4, 5, 6],
          stops: [
            { stop: "", time: "", day: 0 },
            { stop: "", time: "", day: 0 },
          ],
        }}
      />
    </>
  );
}
