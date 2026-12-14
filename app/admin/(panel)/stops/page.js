import Link from "next/link";
import { getStop } from "@/lib/trips";
import { loadNetwork, timingsForStop } from "@/app/admin/_lib/network-admin";
import { Empty, PageHeader, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { ActivePill, NetworkNotice, SavedLine, param } from "@/components/admin/network/parts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Stops" };

const CODE = /^[A-Z]{2,5}$/;

export default async function StopsPage({ searchParams }) {
  const sp = await searchParams;
  const { state, net } = await loadNetwork();
  const ready = state === "ready";

  const header = (
    <PageHeader
      title="Stops"
      description="The cities where buses stop. Order sets how they are listed on the website and in fares."
      actions={
        ready ? (
          <Link href="/admin/stops/new" className="btn btn-primary">
            Add stop
          </Link>
        ) : null
      }
    />
  );
  if (!ready) {
    return (
      <>
        {header}
        <NetworkNotice state={state} />
      </>
    );
  }

  const saved = param(sp, "saved", CODE);
  const deleted = param(sp, "deleted", CODE);
  const message = saved
    ? `${getStop(net, saved)?.name ?? `Stop ${saved}`} saved.`
    : deleted
      ? `Stop ${deleted} deleted.`
      : "";

  return (
    <>
      {header}
      <SavedLine message={message} />

      {net.stops.length ? (
        <TableWrap label="Stops">
          <Table className="min-w-[720px]">
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Name</Th>
                <Th>Map position</Th>
                <Th num>Order</Th>
                <Th>Used by</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {net.stops.map((s) => {
                const timings = timingsForStop(net, s.code);
                return (
                  <tr key={s.code}>
                    <Th scope="row" className="align-top">
                      <Link href={`/admin/stops/${s.code}`} className="link -my-2 inline-block py-2 font-medium">
                        {s.code}
                        <span className="sr-only">, edit {s.name}</span>
                      </Link>
                    </Th>
                    <Td className="whitespace-nowrap">{s.name}</Td>
                    <Td>{s.lat != null && s.lng != null ? "Yes" : <span className="text-muted">No</span>}</Td>
                    <Td num>{s.sort}</Td>
                    <Td>
                      {timings.length ? (
                        <>
                          {timings.length} {timings.length === 1 ? "timing" : "timings"}
                          <span className="block text-[13px] text-muted">{timings.map((t) => t.code).join(", ")}</span>
                        </>
                      ) : (
                        <span className="text-muted">No timings</span>
                      )}
                    </Td>
                    <Td>
                      <ActivePill active={s.active} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <Empty>No stops yet. Add at least two stops before adding a timing.</Empty>
      )}
    </>
  );
}
