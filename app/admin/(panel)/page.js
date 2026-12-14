import Link from "next/link";
import { isDbConfigured } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import { addDays, capacity, formatDate, formatTime, getService, runsOn, serviceBus, stopName, todayIST } from "@/lib/trips";
import { latestBookings, loadLedger, loadTripBookings, sumDays } from "@/app/admin/_lib/data";
import { coachLabel, formatDateTimeIST, formatMonth, inr, timingFlag } from "@/app/admin/_lib/format";
import { DbNotice, Empty, KpiGrid, PageHeader, Section, StatusPill, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { IncomeChart } from "@/components/admin/income-chart";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

function kpis(t) {
  return [
    { label: "Bookings confirmed", value: t.bookings.toLocaleString("en-IN") },
    { label: "Berths sold", value: t.berths.toLocaleString("en-IN") },
    { label: "Revenue", value: inr(t.revenue) },
    { label: "Refunds", value: inr(t.refunds) },
    { label: "Net income", value: inr(t.net) },
  ];
}

export default async function DashboardPage() {
  const today = todayIST();
  const longToday = formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (!isDbConfigured()) {
    return (
      <>
        <PageHeader title="Dashboard" description={longToday} />
        <DbNotice />
      </>
    );
  }

  const monthFrom = `${today.slice(0, 7)}-01`;
  const chartFrom = addDays(today, -29);
  const from = monthFrom < chartFrom ? monthFrom : chartFrom;
  const [net, ledger, tripBookings, latest] = await Promise.all([
    getNetwork(),
    loadLedger(from, today),
    loadTripBookings(today),
    latestBookings(10),
  ]);

  const todayTotals = sumDays(ledger.days, today, today);
  const monthTotals = sumDays(ledger.days, monthFrom, today);
  const chartDays = ledger.days
    .filter((d) => d.date >= chartFrom)
    .map((d) => ({
      date: d.date,
      label: formatDate(d.date),
      short: formatDate(d.date, { day: "numeric", month: "short" }),
      net: d.net,
      expenses: d.expenses,
    }));

  // Today's trips: active timings (on an active coach) that run today, plus any other timing with bookings today.
  const booked = new Set(tripBookings.map((b) => b.service_code));
  const trips = net.services
    .filter((s) => (s.active && serviceBus(net, s)?.active && runsOn(s, today)) || booked.has(s.code))
    .sort((a, b) => a.stops[0].time.localeCompare(b.stops[0].time) || a.code.localeCompare(b.code, "en", { numeric: true }))
    .map((s) => {
      const own = tripBookings.filter((b) => b.service_code === s.code);
      const paid = own.filter((b) => b.status === "confirmed");
      const sold = new Set(paid.flatMap((b) => b.seats)).size;
      const tickets = paid.reduce((n, b) => n + b.seats.length, 0);
      const held = own.filter((b) => b.status === "pending").reduce((n, b) => n + b.seats.length, 0);
      const bus = serviceBus(net, s);
      return { service: s, bus, berths: bus ? capacity(bus) : 0, flag: timingFlag(net, s, today), sold, held, resold: tickets - sold };
    });
  // Bookings today on timings that were deleted since.
  const deleted = [...booked].filter((code) => !getService(net, code)).sort();

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${longToday}, India time`}
        actions={
          <Link href={`/admin/trips?date=${today}`} className="btn btn-secondary">
            Open today&apos;s trips
          </Link>
        }
      />

      <Section id="today" title="Today" description="Counted on the day of payment. Refunds count on the day of cancellation.">
        <KpiGrid items={kpis(todayTotals)} />
      </Section>

      <Section
        id="month"
        title="This month"
        description={`${formatMonth(today.slice(0, 7))}, 1 to ${formatDate(today, { day: "numeric", month: "short" })}`}
      >
        <KpiGrid items={kpis(monthTotals)} />
      </Section>

      <Section id="trips" title="Today's trips" description="Berths booked counts each berth once. A berth sold again for a later part of the route shows as resold.">
        {trips.length === 0 ? <Empty>No coaches run today.</Empty> : null}
        <ul className={trips.length ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-4" : "hidden"}>
          {trips.map(({ service: s, berths, flag, sold, held, resold }) => {
            const first = s.stops[0];
            const last = s.stops[s.stops.length - 1];
            const pct = berths ? Math.min(100, Math.round((sold / berths) * 100)) : 0;
            return (
              <li key={s.code} className="card flex flex-col p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[22px] font-medium tracking-[-0.02em]">{formatTime(first.time)}</p>
                  <span className="pill bg-surface text-ink">{s.shift === "night" ? "Night" : "Day"}</span>
                </div>
                <p className="mt-1 font-medium">
                  {stopName(net, first.stop)} to {stopName(net, last.stop)}
                </p>
                <p className="meta">
                  {s.code} · {coachLabel(net, s.bus_code)} · arrives {formatTime(last.time)}
                  {last.day ? (last.day === 1 ? " next day" : ` after ${last.day} days`) : ""}
                </p>
                {flag ? <p className="pill mt-1.5 self-start bg-warn-soft text-warn">{flag[0].toUpperCase() + flag.slice(1)}</p> : null}
                <div className="mt-4 flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="font-medium">Berths booked</span>
                  <span className="tabular-nums">
                    <span className="font-medium">{sold}</span>
                    {berths ? ` of ${berths}` : ""}
                  </span>
                </div>
                <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-action-soft">
                  <div className="h-full rounded-full bg-action" style={{ width: `${pct}%` }} />
                </div>
                <p className="meta mt-1.5 text-[13px]">
                  {pct}% full{resold ? ` · ${resold} resold for part of the route` : ""}{held ? ` · ${held} on hold, unpaid` : ""}
                </p>
                <Link href={`/admin/trips?date=${today}&service=${s.code}`} className="link mt-2 inline-flex min-h-11 items-center self-start text-[14px]">
                  Open berth chart<span className="sr-only"> for {s.code}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {deleted.length ? (
          <p className="meta mt-3">
            Bookings today on {deleted.length === 1 ? "a timing that was" : "timings that were"} deleted: {deleted.join(", ")}.{" "}
            <Link href={`/admin/trips?date=${today}`} className="link inline-flex min-h-11 items-center">
              See them in Trips
            </Link>
          </p>
        ) : null}
      </Section>

      <Section id="chart" title="Income and expenses, last 30 days" description="Net income is revenue minus refunds, by day.">
        <div className="card p-4 sm:p-6">
          <IncomeChart days={chartDays} />
        </div>
      </Section>

      <Section
        id="latest"
        title="Latest bookings"
        actions={
          <Link href="/admin/bookings" className="link inline-flex min-h-11 items-center text-[14px]">
            See all bookings
          </Link>
        }
      >
        {latest.length ? (
          <TableWrap label="Latest bookings">
            <Table className="min-w-[860px]">
              <thead>
                <tr>
                  <Th>PNR</Th>
                  <Th>Trip date</Th>
                  <Th>Timing</Th>
                  <Th>From → to</Th>
                  <Th num>Berths</Th>
                  <Th num>Amount</Th>
                  <Th>Status</Th>
                  <Th>Booked at</Th>
                </tr>
              </thead>
              <tbody>
                {latest.map((b) => (
                  <tr key={b.pnr}>
                    <Td>
                      <Link href={`/admin/bookings/${b.pnr}`} className="link -my-2 inline-block py-2 font-medium">
                        {b.pnr}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap">{formatDate(b.trip_date)}</Td>
                    <Td>{b.service_code}</Td>
                    <Td className="whitespace-nowrap">
                      {stopName(net, b.from_stop)} → {stopName(net, b.to_stop)}
                    </Td>
                    <Td num>{b.seats.length}</Td>
                    <Td num>{inr(b.amount)}</Td>
                    <Td>
                      <StatusPill status={b.status} />
                    </Td>
                    <Td className="whitespace-nowrap">{formatDateTimeIST(b.created_at)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        ) : (
          <Empty>No bookings yet.</Empty>
        )}
      </Section>
    </>
  );
}
