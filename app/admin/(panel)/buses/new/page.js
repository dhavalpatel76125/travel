import { loadNetwork } from "@/app/admin/_lib/network-admin";
import { PageHeader } from "@/components/admin/ui";
import { BackLink, NetworkNotice } from "@/components/admin/network/parts";
import { BusForm } from "@/components/admin/network/bus-form";
import { saveBusAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add bus" };

const NEW_BUS = {
  code: "",
  name: "",
  model: "Volvo AC sleeper",
  reg_no: "",
  layout: "1+2",
  lower_rows: 6,
  upper_rows: 6,
  lower_extra: "0",
  active: true,
  blocked: [],
};

export default async function NewBusPage() {
  const { state } = await loadNetwork();
  return (
    <>
      <BackLink href="/admin/buses">All buses</BackLink>
      <PageHeader title="Add bus" description="Set the berth layout, then mark any berth that is never sold." />
      {state === "ready" ? <BusForm action={saveBusAction} initial={NEW_BUS} editing="" /> : <NetworkNotice state={state} />}
    </>
  );
}
