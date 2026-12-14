import Link from "next/link";
import { isDbConfigured } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import { formatDate, formatTime, isISODate, stopName } from "@/lib/trips";
import { BOOKING_SORT_LABELS, PER_PAGE, listBookings } from "@/app/admin/_lib/data";
import { STATUS_LABELS, formatDateTimeIST, inr, one, pageParam, stopLabel, timingFlag } from "@/app/admin/_lib/format";
import { DbNotice, Empty, PageHeader, StatusPill, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { Pagination, pageHref, pageSummary } from "@/components/admin/pagination";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bookings" };

const PATH = "/admin/bookings";

function readFilters(sp) {
  const code = (v, re) => {
    const s = one(v).trim().toUpperCase();
    return re.test(s) ? s : "";
  };
  let from = one(sp.from);
  let to = one(sp.to);
  from = isISODate(from) ? from : "";
  to = isISODate(to) ? to : "";
  if (from && to && from > to) [from, to] = [to, from];
  const status = one(sp.status);
  const sort = one(sp.sort);
  return {
    q: one(sp.q).trim().replace(/\s+/g, " ").slice(0, 60),
    from,
    to,
    status: STATUS_LABELS[status] ? status : "",
    service: code(sp.service, /^[A-Z0-9-]{2,12}$/),
    board: code(sp.board, /^[A-Z]{2,5}$/),
    drop: code(sp.drop, /^[A-Z]{2,5}$/),
    sort: BOOKING_SORT_LABELS[sort] && sort !== "booked" ? sort : "",
  };
}

/** Timing choices: active ones first; a code from the address that is not in the network stays choosable. */
function timingOptions(net, current) {
  const list = [...net.services]
    .sort((a, b) => Number(b.active) - Number(a.active) || a.code.localeCompare(b.code, "en", { numeric: true }))
    .map((s) => {
      const first = s.stops[0];
      const last = s.stops[s.stops.length - 1];
      const flag = timingFlag(net, s);
      return {
        value: s.code,
        label: `${s.code}, ${formatTime(first.time)} ${stopName(net, first.stop)} to ${stopName(net, last.stop)}${flag ? ` (${flag})` : ""}`,
      };
    });
  if (current && !list.some((o) => o.value === current)) list.push({ value: current, label: `${current} (deleted)` });
  return list;
}

function stopOptions(net, current) {
  const list = net.stops.map((s) => ({ value: s.code, label: stopLabel(net, s.code) }));
  if (current && !list.some((o) => o.value === current)) list.push({ value: current, label: current });
  return list;
}

function Select({ id, name, label, value, all, options }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select id={id} name={name} defaultValue={value} className="field">
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function passengerText(passengers) {
  const list = passengers ?? [];
  if (!list.length) return "";
  return list.length > 1 ? `${list[0].name} +${list.length - 1}` : list[0].name;
}

export default async function BookingsPage({ searchParams }) {
  const sp = await searchParams;
  const f = readFilters(sp);
  const page = pageParam(sp.page);
  if (!isDbConfigured()) {
    return (
      <>
        <PageHeader title="Bookings" />
        <DbNotice />
      </>
    );
  }

  const [net, result] = await Promise.all([getNetwork(), listBookings({ ...f, page })]);
  const { rows, total, pageCount, limitedSearch } = result;
  const filters = Boolean(f.from || f.to || f.status || f.service || f.board || f.drop);
  const filtered = Boolean(f.q) || filters;
  const params = { ...f }; // every filter, kept by the page links

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Trip dates are the day the coach leaves its first stop."
      />

      <form action={PATH} method="get" role="search" aria-label="Find bookings" className="card mb-6 p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0 sm:col-span-2">
            <label htmlFor="f-q" className="label">
              Search PNR, phone or passenger name
            </label>
            <input id="f-q" name="q" type="search" defaultValue={f.q} maxLength={60} className="field" autoComplete="off" />
          </div>
          <div className="min-w-0">
            <label htmlFor="f-from" className="label">
              Trip date from
            </label>
            <input id="f-from" name="from" type="date" defaultValue={f.from} className="field" />
          </div>
          <div className="min-w-0">
            <label htmlFor="f-to" className="label">
              Trip date to
            </label>
            <input id="f-to" name="to" type="date" defaultValue={f.to} className="field" />
          </div>
          <Select
            id="f-status"
            name="status"
            label="Status"
            value={f.status}
            all="All statuses"
            options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Select id="f-service" name="service" label="Timing" value={f.service} all="All timings" options={timingOptions(net, f.service)} />
          <Select id="f-board" name="board" label="Boarding stop" value={f.board} all="Any stop" options={stopOptions(net, f.board)} />
          <Select id="f-drop" name="drop" label="Drop stop" value={f.drop} all="Any stop" options={stopOptions(net, f.drop)} />
          <div className="min-w-0">
            <label htmlFor="f-sort" className="label">
              Sort
            </label>
            <select id="f-sort" name="sort" defaultValue={f.sort || "booked"} className="field">
              {Object.entries(BOOKING_SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-primary">
            Show bookings
          </button>
          {filtered || f.sort ? (
            <Link href={PATH} className="link inline-flex min-h-11 items-center text-[14px]">
              Clear filters
            </Link>
          ) : null}
        </div>
      </form>

      {limitedSearch ? (
        <p className="mb-3 rounded-sm bg-warn-soft px-4 py-3 text-[14px] text-warn">
          Search covers PNR and phone only until supabase/002_admin_network.sql is run in Supabase. Then names and email work too.
        </p>
      ) : null}

      {rows.length ? (
        <>
          <p className="meta mb-3" role="status">
            {pageSummary({ page: result.page, perPage: PER_PAGE, total, noun: ["booking", "bookings"] })}
          </p>
          <TableWrap label="Bookings">
            <Table className="min-w-[1180px]">
              <thead>
                <tr>
                  <Th>PNR</Th>
                  <Th>Trip date</Th>
                  <Th>Timing</Th>
                  <Th>From → to</Th>
                  <Th>Passengers</Th>
                  <Th>Berths</Th>
                  <Th>Phone</Th>
                  <Th num>Amount</Th>
                  <Th>Status</Th>
                  <Th>Booked at</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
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
                    <Td className="max-w-[220px]">{passengerText(b.passengers)}</Td>
                    <Td>{(b.seats ?? []).join(", ")}</Td>
                    <Td className="whitespace-nowrap tabular-nums">{b.phone}</Td>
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
          <Pagination path={PATH} params={params} page={result.page} pageCount={pageCount} />
        </>
      ) : (
        <Empty>
          {filtered ? (
            <>
              {f.q ? <>No bookings match &ldquo;{f.q}&rdquo;{filters ? " with these filters" : ""}.</> : "No bookings match these filters."}{" "}
              <Link href={pageHref(PATH, f.sort ? { sort: f.sort } : {})} className="link">
                Clear filters
              </Link>
            </>
          ) : (
            "No bookings yet."
          )}
        </Empty>
      )}
    </>
  );
}
