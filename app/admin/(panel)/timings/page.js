import Link from "next/link";
import { formatTime, getBus, stopName } from "@/lib/trips";
import { loadNetwork, missingFares } from "@/app/admin/_lib/network-admin";
import { Empty, PageHeader, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { ActivePill, NetworkNotice, SavedLine, dayOffsetText, daysText, param } from "@/components/admin/network/parts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Timings" };

const CODE = /^[A-Z0-9-]{2,12}$/;

export default async function TimingsPage({ searchParams }) {
  const sp = await searchParams;
  const { state, net } = await loadNetwork();
  const ready = state === "ready";

  const header = (
    <PageHeader
      title="Timings"
      description="Each timing is one bus on one route, with its stops, times and the days it runs. Times are India time."
      actions={
        ready ? (
          <Link href="/admin/timings/new" className="btn btn-primary">
            Add timing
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
  const message = saved ? `Timing ${saved} saved.` : deleted ? `Timing ${deleted} deleted.` : "";

  const rows = net.services.map((s) => {
    const first = s.stops[0];
    const last = s.stops[s.stops.length - 1];
    const missing = missingFares(net, s).map(([a, b]) => `${stopName(net, a)} – ${stopName(net, b)}`);
    return { s, first, last, missing, bus: getBus(net, s.bus_code) };
  });
  const flagged = rows.filter((r) => r.s.active && r.missing.length).length;

  return (
    <>
      {header}
      <SavedLine message={message} />
      {flagged ? (
        <p className="mb-6 rounded-sm bg-warn-soft px-4 py-3 text-warn">
          {flagged === 1 ? "1 active timing is" : `${flagged} active timings are`} missing a fare, so those journeys cannot be
          booked.{" "}
          <Link href="/admin/fares" className="link font-medium">
            Set fares
          </Link>
        </p>
      ) : null}

      {rows.length ? (
        <TableWrap label="Timings">
          <Table className="min-w-[980px]">
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Bus</Th>
                <Th>Route</Th>
                <Th>Departs</Th>
                <Th>Arrives</Th>
                <Th>Days</Th>
                <Th>Day or night</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, first, last, missing, bus }) => (
                <tr key={s.code}>
                  <Th scope="row" className="align-top">
                    <Link href={`/admin/timings/${s.code}`} className="link -my-2 inline-block py-2 font-medium">
                      {s.code}
                      <span className="sr-only">, edit</span>
                    </Link>
                  </Th>
                  <Td className="whitespace-nowrap">
                    {bus ? bus.name : s.bus_code}
                    {bus && !bus.active ? <span className="block text-[13px] text-muted">Inactive bus</span> : null}
                  </Td>
                  <Td className="min-w-[240px]">
                    {stopName(net, first.stop)} → {stopName(net, last.stop)}
                    {s.stops.length > 2 ? (
                      <span className="block text-[13px] text-muted">
                        via {s.stops.slice(1, -1).map((x) => stopName(net, x.stop)).join(", ")}
                      </span>
                    ) : null}
                    {missing.length ? (
                      <span className="mt-1 block text-[14px] text-warn">
                        {missing.length === 1 ? "Fare missing for " : "Fares missing for "}
                        {missing.join(", ")}:{" "}
                        <Link href="/admin/fares" className="link font-medium">
                          set {missing.length === 1 ? "it" : "them"} in Fares
                        </Link>
                      </span>
                    ) : null}
                  </Td>
                  <Td className="whitespace-nowrap tabular-nums">{formatTime(first.time)}</Td>
                  <Td className="whitespace-nowrap tabular-nums">
                    {formatTime(last.time)}
                    {last.day ? <span className="text-muted"> {dayOffsetText(last.day)}</span> : null}
                  </Td>
                  <Td>{daysText(s.days)}</Td>
                  <Td>{s.shift === "night" ? "Night" : "Day"}</Td>
                  <Td>
                    <ActivePill active={s.active} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <Empty>No timings yet. Add a timing to put a bus on a route.</Empty>
      )}
    </>
  );
}
