import Link from "next/link";
import { LAYOUTS } from "@/lib/config";
import { busSeats, capacity, formatINR, getBus } from "@/lib/trips";
import { loadNetwork, timingsForBus } from "@/app/admin/_lib/network-admin";
import { Empty, PageHeader, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { ActivePill, NetworkNotice, SavedLine, param } from "@/components/admin/network/parts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Buses" };

const CODE = /^[A-Z0-9-]{1,10}$/;

export default async function BusesPage({ searchParams }) {
  const sp = await searchParams;
  const { state, net } = await loadNetwork();
  const ready = state === "ready";

  const header = (
    <PageHeader
      title="Buses"
      description="Every coach, its berth layout and which berths are for sale."
      actions={
        ready ? (
          <Link href="/admin/buses/new" className="btn btn-primary">
            Add bus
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
    ? `${getBus(net, saved)?.name ?? `Bus ${saved}`} saved.`
    : deleted
      ? `Bus ${deleted} deleted.`
      : "";

  return (
    <>
      {header}
      <SavedLine message={message} />

      {net.buses.length ? (
        <TableWrap label="Buses">
          <Table className="min-w-[900px]">
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Name</Th>
                <Th>Registration no.</Th>
                <Th>Layout</Th>
                <Th num>Berths</Th>
                <Th num>Lower extra</Th>
                <Th>Timings</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {net.buses.map((b) => {
                const total = busSeats(b).length;
                const sellable = capacity(b);
                const timings = timingsForBus(net, b.code);
                return (
                  <tr key={b.code}>
                    <Th scope="row" className="align-top">
                      <Link href={`/admin/buses/${b.code}`} className="link -my-2 inline-block py-2 font-medium">
                        {b.code}
                        <span className="sr-only">, edit {b.name}</span>
                      </Link>
                    </Th>
                    <Td className="whitespace-nowrap">
                      {b.name}
                      <span className="block text-[13px] text-muted">{b.model}</span>
                    </Td>
                    <Td className="whitespace-nowrap">{b.reg_no || <span className="text-muted">Not given</span>}</Td>
                    <Td className="whitespace-nowrap">{LAYOUTS[b.layout]?.label ?? b.layout}</Td>
                    <Td num>
                      {sellable}
                      {sellable !== total ? <span className="block text-[13px] text-muted">{total - sellable} not for sale</span> : null}
                    </Td>
                    <Td num>{formatINR(b.lower_extra)}</Td>
                    <Td>
                      {timings.length ? (
                        <span className="flex flex-wrap gap-x-2">
                          {timings.map((s) => (
                            <Link key={s.code} href={`/admin/timings/${s.code}`} className="link -my-2 inline-block py-2">
                              {s.code}
                            </Link>
                          ))}
                        </span>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </Td>
                    <Td>
                      <ActivePill active={b.active} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <Empty>No buses yet. Add the first bus, then give it a timing.</Empty>
      )}
    </>
  );
}
