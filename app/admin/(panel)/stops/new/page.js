import { loadNetwork } from "@/app/admin/_lib/network-admin";
import { PageHeader } from "@/components/admin/ui";
import { BackLink, NetworkNotice } from "@/components/admin/network/parts";
import { StopForm } from "@/components/admin/network/stop-form";
import { saveStopAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add stop" };

export default async function NewStopPage() {
  const { state, net } = await loadNetwork();
  const nextSort = state === "ready" ? Math.max(0, ...net.stops.map((s) => s.sort ?? 0)) + 1 : 1;
  return (
    <>
      <BackLink href="/admin/stops">All stops</BackLink>
      <PageHeader title="Add stop" description="A new city. Add it to a timing and set its fares afterwards." />
      {state === "ready" ? (
        <StopForm
          action={saveStopAction}
          editing=""
          initial={{ code: "", name: "", lat: "", lng: "", sort: String(nextSort), active: true }}
        />
      ) : (
        <NetworkNotice state={state} />
      )}
    </>
  );
}
