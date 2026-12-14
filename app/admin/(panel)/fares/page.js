import Link from "next/link";
import { farePairs, faresNeeded, loadNetwork } from "@/app/admin/_lib/network-admin";
import { Empty, PageHeader } from "@/components/admin/ui";
import { NetworkNotice, SavedLine, param } from "@/components/admin/network/parts";
import { FaresForm } from "@/components/admin/network/fares-form";
import { saveFaresAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fares" };

export default async function FaresPage({ searchParams }) {
  const sp = await searchParams;
  const { state, net } = await loadNetwork();
  const header = (
    <PageHeader
      title="Fares"
      description={`Fare per berth between two stops, the same in both directions. GST${
        net ? ` at ${net.settings.gstRate}%` : ""
      } is included. A lower berth adds its bus's extra fare.`}
    />
  );
  if (state !== "ready") {
    return (
      <>
        {header}
        <NetworkNotice state={state} />
      </>
    );
  }

  const needed = faresNeeded(net);
  const pairs = farePairs(net).map((p) => ({ ...p, amount: net.fares[p.key] ?? null, usedBy: needed[p.key] ?? [] }));
  const missing = pairs.filter((p) => p.amount == null && p.usedBy.length).length;
  const saved = param(sp, "saved", /^fares$/);

  return (
    <>
      {header}
      <SavedLine message={saved ? "Fares saved." : ""} />

      {pairs.length ? (
        <>
          {missing ? (
            <p className="mb-6 rounded-sm bg-warn-soft px-4 py-3 text-warn">
              {missing === 1 ? "1 fare that an active timing needs is" : `${missing} fares that active timings need are`}{" "}
              missing. Passengers cannot book those journeys until a fare is set.
            </p>
          ) : null}
          <p className="meta mb-4">Leave a box blank for no fare between those stops.</p>
          <FaresForm action={saveFaresAction} pairs={pairs} />
        </>
      ) : (
        <Empty>
          Fares need at least two active stops.{" "}
          <Link href="/admin/stops" className="link">
            Go to stops
          </Link>
        </Empty>
      )}
    </>
  );
}
