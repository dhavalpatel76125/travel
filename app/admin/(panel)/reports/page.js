import { isDbConfigured } from "@/lib/db";
import { formatDate } from "@/lib/trips";
import { buildMonthReport } from "@/app/admin/_lib/report";
import { currentMonth, formatMonth, inr, isMonth } from "@/app/admin/_lib/format";
import { DbNotice, Empty, KpiGrid, PageHeader, Section, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { MonthPicker } from "@/components/admin/month-picker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports" };

const strong = "border-t border-line-strong font-medium";

export default async function ReportsPage({ searchParams }) {
  const sp = await searchParams;
  const month = isMonth(sp.month) ? sp.month : currentMonth();
  const monthName = formatMonth(month);
  if (!isDbConfigured()) {
    return (
      <>
        <PageHeader title="Reports" description={`Profit and loss, ${monthName}`} />
        <DbNotice />
      </>
    );
  }

  const r = await buildMonthReport(month);
  const scope = r.isCurrent
    ? `${monthName}, 1 to ${formatDate(r.today, { day: "numeric", month: "short" })} (month to date)`
    : monthName;

  return (
    <>
      <PageHeader
        title="Reports"
        description={`Profit and loss, ${scope}`}
        actions={
          <a href={`/admin/reports/csv?month=${month}`} className="btn btn-secondary" download>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M9 2.5v9M5 8l4 4 4-4M3 15.5h12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Download CSV
          </a>
        }
      />
      <MonthPicker path="/admin/reports" month={month} />

      {r.isFuture ? (
        <Empty>{monthName} has not started yet.</Empty>
      ) : (
        <>
          <Section id="summary" title="Summary" description="Revenue counts on the day of payment, refunds on the day of cancellation. India time.">
            <KpiGrid
              items={[
                { label: "Revenue", value: inr(r.revenue) },
                { label: "Refunds", value: inr(r.refunds) },
                { label: "Net income", value: inr(r.net) },
                { label: "Expenses", value: inr(r.expenses) },
                { label: "Profit", value: inr(r.profit) },
              ]}
            />
          </Section>

          <div className="mt-10 grid gap-x-8 gap-y-10 xl:grid-cols-2">
            <Section id="pl" title="Profit and loss" className="mt-0 min-w-0">
              <TableWrap label="Profit and loss statement">
                <Table className="min-w-[360px]">
                  <thead>
                    <tr>
                      <Th>Item</Th>
                      <Th num>Amount</Th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <Th scope="row">Revenue from fares</Th>
                      <Td num>{inr(r.revenue)}</Td>
                    </tr>
                    <tr>
                      <Th scope="row">Less refunds</Th>
                      <Td num>{inr(-r.refunds)}</Td>
                    </tr>
                    <tr>
                      <Th scope="row" className={strong}>
                        Net income
                      </Th>
                      <Td num className={strong}>
                        {inr(r.net)}
                      </Td>
                    </tr>
                    {Object.entries(r.byCategory).map(([cat, amount]) => (
                      <tr key={cat}>
                        <Th scope="row" className="pl-8 first:pl-8">
                          {cat}
                        </Th>
                        <Td num className={amount ? "" : "text-muted"}>
                          {inr(-amount)}
                        </Td>
                      </tr>
                    ))}
                    <tr>
                      <Th scope="row" className={strong}>
                        Total expenses
                      </Th>
                      <Td num className={strong}>
                        {inr(-r.expenses)}
                      </Td>
                    </tr>
                    <tr>
                      <Th scope="row" className={strong}>
                        Profit
                      </Th>
                      <Td num className={strong}>
                        {inr(r.profit)}
                      </Td>
                    </tr>
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            <div className="min-w-0">
              <Section id="coach" title="By coach" description="Fare income goes to the coach that runs the timing now." className="mt-0">
                <TableWrap label="Profit by coach">
                  <Table className="min-w-[520px]">
                    <thead>
                      <tr>
                        <Th>Coach</Th>
                        <Th num>Net income</Th>
                        <Th num>Expenses</Th>
                        <Th num>Profit</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.coaches.map((c) => (
                        <tr key={c.code}>
                          <Th scope="row">
                            {c.name}
                            <span className="block text-[13px] text-muted">{c.services.length ? c.services.join(", ") : "No timings"}</span>
                          </Th>
                          <Td num>{inr(c.income)}</Td>
                          <Td num>{inr(c.expenses)}</Td>
                          <Td num className="font-medium">
                            {inr(c.profit)}
                          </Td>
                        </tr>
                      ))}
                      {r.unassigned ? (
                        <tr>
                          <Th scope="row">
                            Deleted timings
                            <span className="block text-[13px] text-muted">{r.unassigned.codes.join(", ")}</span>
                          </Th>
                          <Td num>{inr(r.unassigned.income)}</Td>
                          <Td num className="text-muted">
                            {inr(0)}
                          </Td>
                          <Td num className="font-medium">
                            {inr(r.unassigned.income)}
                          </Td>
                        </tr>
                      ) : null}
                      <tr>
                        <Th scope="row">
                          Office
                          <span className="block text-[13px] text-muted">Rent and other shared costs</span>
                        </Th>
                        <Td num className="text-muted">
                          {inr(0)}
                        </Td>
                        <Td num>{inr(r.officeExpenses)}</Td>
                        <Td num className="font-medium">
                          {inr(-r.officeExpenses)}
                        </Td>
                      </tr>
                      <tr>
                        <Th scope="row" className={strong}>
                          Total
                        </Th>
                        <Td num className={strong}>
                          {inr(r.net)}
                        </Td>
                        <Td num className={strong}>
                          {inr(r.expenses)}
                        </Td>
                        <Td num className={strong}>
                          {inr(r.profit)}
                        </Td>
                      </tr>
                    </tbody>
                  </Table>
                </TableWrap>

                <TableWrap label="Income by timing" className="mt-4">
                  <Table className="min-w-[520px]">
                    <thead>
                      <tr>
                        <Th>Timing</Th>
                        <Th num>Revenue</Th>
                        <Th num>Refunds</Th>
                        <Th num>Net income</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.services.length === 0 ? (
                        <tr>
                          <Td colSpan={4} className="text-muted">
                            No timings yet.
                          </Td>
                        </tr>
                      ) : null}
                      {r.services.map((s) => (
                        <tr key={s.code}>
                          <Th scope="row">
                            {s.code}
                            <span className="text-muted">
                              {s.busName ? `, ${s.busName}, ${s.shift}` : ""}
                              {s.flag ? ` (timing ${s.flag})` : ""}
                            </span>
                            {s.route ? <span className="block text-[13px] text-muted">{s.route}</span> : null}
                          </Th>
                          <Td num>{inr(s.revenue)}</Td>
                          <Td num>{inr(s.refunds)}</Td>
                          <Td num>{inr(s.net)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>

              <Section id="gst" title="GST" description={`GST at ${r.gst.rate}% included in fares.`}>
                <dl className="card px-4 py-1.5">
                  {[
                    ["Net income (GST included)", inr(r.net)],
                    [`GST at ${r.gst.rate}%`, inr(r.gst.included)],
                    ["Taxable value", inr(r.gst.taxable)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
                      <dt>{k}</dt>
                      <dd className="tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="meta mt-2">
                  GST = net income × {r.gst.rate} / {100 + r.gst.rate}. A guide figure: confirm the return with your accountant.
                </p>
              </Section>
            </div>
          </div>

          <Section id="daily" title="By day" description="Income is net income (revenue minus refunds).">
            {r.days.length ? (
              <TableWrap label="Income, expenses and profit by day">
                <Table className="min-w-[560px]">
                  <thead>
                    <tr>
                      <Th>Date</Th>
                      <Th num>Income</Th>
                      <Th num>Expenses</Th>
                      <Th num>Profit</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.days.map((d) => (
                      <tr key={d.date}>
                        <Th scope="row" className="whitespace-nowrap">
                          {formatDate(d.date)}
                        </Th>
                        <Td num>{inr(d.net)}</Td>
                        <Td num>{inr(d.expenses)}</Td>
                        <Td num>{inr(d.profit)}</Td>
                      </tr>
                    ))}
                    <tr>
                      <Th scope="row" className={strong}>
                        Total
                      </Th>
                      <Td num className={strong}>
                        {inr(r.days.reduce((n, d) => n + d.net, 0))}
                      </Td>
                      <Td num className={strong}>
                        {inr(r.days.reduce((n, d) => n + d.expenses, 0))}
                      </Td>
                      <Td num className={strong}>
                        {inr(r.days.reduce((n, d) => n + d.profit, 0))}
                      </Td>
                    </tr>
                  </tbody>
                </Table>
              </TableWrap>
            ) : (
              <Empty>No days to show.</Empty>
            )}
          </Section>
        </>
      )}
    </>
  );
}
