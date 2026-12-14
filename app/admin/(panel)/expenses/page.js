import Link from "next/link";
import { isDbConfigured } from "@/lib/db";
import { getNetwork } from "@/lib/network";
import { EXPENSE_CATEGORIES } from "@/lib/config";
import { formatDate, todayIST } from "@/lib/trips";
import { addExpense, deleteExpense } from "@/app/admin/_lib/actions";
import { PER_PAGE, expenseRows, listExpenses } from "@/app/admin/_lib/data";
import {
  coachLabel,
  coachOptions,
  currentMonth,
  formatMonth,
  inr,
  isMonth,
  monthEnd,
  monthStart,
  one,
  pageParam,
} from "@/app/admin/_lib/format";
import { DbNotice, Empty, PageHeader, Section, Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { ExpenseForm } from "@/components/admin/expense-form";
import { MonthPicker } from "@/components/admin/month-picker";
import { Pagination, pageHref, pageSummary } from "@/components/admin/pagination";

export const dynamic = "force-dynamic";
export const metadata = { title: "Expenses" };

const PATH = "/admin/expenses";

function readFilters(sp) {
  const month = one(sp.month);
  const category = one(sp.category);
  const coach = one(sp.coach).trim();
  return {
    month: isMonth(month) ? month : currentMonth(),
    category: EXPENSE_CATEGORIES.includes(category) ? category : "",
    coach: coach === "office" || /^[A-Z0-9-]{1,10}$/.test(coach) ? coach : "",
    note: one(sp.note).trim().replace(/\s+/g, " ").slice(0, 60),
  };
}

/** Column key of an expense in the totals table: its bus code, or "office". */
const colKey = (busCode) => busCode || "office";

export default async function ExpensesPage({ searchParams }) {
  const sp = await searchParams;
  const f = readFilters(sp);
  const page = pageParam(sp.page);
  const { month } = f;
  if (!isDbConfigured()) {
    return (
      <>
        <PageHeader title="Expenses" description={formatMonth(month)} />
        <DbNotice />
      </>
    );
  }

  const [net, list, all] = await Promise.all([getNetwork(), listExpenses({ ...f, page }), expenseRows(f)]);
  const { rows, total, pageCount } = list;
  const today = todayIST();
  const defaultDate = today >= monthStart(month) && today <= monthEnd(month) ? today : monthStart(month);
  const filters = Boolean(f.category || f.coach || f.note);
  const keep = { category: f.category, coach: f.coach, note: f.note }; // carried by the month arrows
  const params = { month, ...keep }; // carried by the page links

  // ----- totals for the whole filtered month (every page) -----
  // Columns: the chosen coach only, or every active coach plus any other coach and Office that have expenses.
  const sums = {};
  for (const r of all) sums[colKey(r.bus_code)] = (sums[colKey(r.bus_code)] ?? 0) + r.amount;
  let cols;
  if (f.coach) cols = [f.coach];
  else {
    const codes = net.buses.filter((b) => b.active || sums[b.code]).map((b) => b.code);
    for (const k of Object.keys(sums)) if (k !== "office" && !codes.includes(k)) codes.push(k);
    cols = [...codes, "office"];
  }
  const colLabel = (k) => coachLabel(net, k === "office" ? null : k);
  const categories = f.category ? [f.category] : [...EXPENSE_CATEGORIES];
  for (const r of all) if (!categories.includes(r.category)) categories.push(r.category);
  const byCat = Object.fromEntries(categories.map((c) => [c, { total: 0 }]));
  const colTotals = { total: 0 };
  for (const r of all) {
    const k = colKey(r.bus_code);
    const cat = (byCat[r.category] ??= { total: 0 });
    cat[k] = (cat[k] ?? 0) + r.amount;
    cat.total += r.amount;
    colTotals[k] = (colTotals[k] ?? 0) + r.amount;
    colTotals.total += r.amount;
  }

  const coaches = coachOptions(net);
  const scope = filters ? "matching the filters" : "in all";

  return (
    <>
      <PageHeader
        title="Expenses"
        description={`${formatMonth(month)}: ${total.toLocaleString("en-IN")} ${total === 1 ? "entry" : "entries"}, ${inr(colTotals.total)} ${scope}`}
      />
      <MonthPicker
        path={PATH}
        month={month}
        keep={keep}
        submitLabel="Show expenses"
        after={
          filters ? (
            <Link href={pageHref(PATH, { month })} className="link inline-flex min-h-12 items-center text-[14px]">
              Clear filters
            </Link>
          ) : null
        }
      >
        <div className="w-full min-w-0 sm:w-[200px]">
          <label htmlFor="e-category" className="label">
            Category
          </label>
          <select id="e-category" name="category" defaultValue={f.category} className="field">
            <option value="">All categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="w-full min-w-0 sm:w-[200px]">
          <label htmlFor="e-coach" className="label">
            Coach
          </label>
          <select id="e-coach" name="coach" defaultValue={f.coach} className="field">
            <option value="">All coaches and office</option>
            {coaches.map((c) => (
              <option key={c.value || "office"} value={c.value || "office"}>
                {c.label}
              </option>
            ))}
            {f.coach && f.coach !== "office" && !net.buses.some((b) => b.code === f.coach) ? (
              <option value={f.coach}>{coachLabel(net, f.coach)}</option>
            ) : null}
          </select>
        </div>
        <div className="w-full min-w-0 sm:w-[220px]">
          <label htmlFor="e-note" className="label">
            Note contains
          </label>
          <input id="e-note" name="note" type="search" defaultValue={f.note} maxLength={60} autoComplete="off" className="field" />
        </div>
      </MonthPicker>

      <Section id="add" title="Add expense">
        <div className="card p-4 sm:p-5">
          <ExpenseForm key={month} action={addExpense} categories={EXPENSE_CATEGORIES} coaches={coaches} defaultDate={defaultDate} />
        </div>
      </Section>

      <Section
        id="totals"
        title="Totals by category"
        description={`${formatMonth(month)}${filters ? ", expenses matching the filters" : ""}`}
      >
        <TableWrap label="Expense totals by category">
          <Table className={cols.length > 3 ? "min-w-[760px]" : "min-w-[620px]"}>
            <thead>
              <tr>
                <Th>Category</Th>
                {cols.map((k) => (
                  <Th key={k} num>
                    {colLabel(k)}
                  </Th>
                ))}
                <Th num>Total</Th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(byCat).map(([cat, t]) => (
                <tr key={cat}>
                  <Th scope="row">{cat}</Th>
                  {cols.map((k) => (
                    <Td key={k} num className={t[k] ? "" : "text-muted"}>
                      {inr(t[k] ?? 0)}
                    </Td>
                  ))}
                  <Td num className="font-medium">
                    {inr(t.total)}
                  </Td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <Th scope="row" className="border-b-0 border-t border-line-strong font-medium">
                  Total
                </Th>
                {cols.map((k) => (
                  <Td key={k} num className="border-b-0 border-t border-line-strong font-medium">
                    {inr(colTotals[k] ?? 0)}
                  </Td>
                ))}
                <Td num className="border-b-0 border-t border-line-strong font-medium">
                  {inr(colTotals.total)}
                </Td>
              </tr>
            </tfoot>
          </Table>
        </TableWrap>
      </Section>

      <Section id="list" title={filters ? "Matching expenses" : "All expenses"} description="Newest date first.">
        {rows.length ? (
          <>
            <p className="meta mb-3" role="status">
              {pageSummary({ page: list.page, perPage: PER_PAGE, total, noun: ["expense", "expenses"] })}
            </p>
            <TableWrap label={`Expenses, ${formatMonth(month)}`}>
              <Table className="min-w-[760px]">
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Coach</Th>
                    <Th>Category</Th>
                    <Th>Note</Th>
                    <Th num>Amount</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const what = `${r.category}, ${inr(r.amount)}, ${formatDate(r.spent_on, { day: "numeric", month: "short" })}`;
                    return (
                      <tr key={r.id}>
                        <Td className="whitespace-nowrap">{formatDate(r.spent_on)}</Td>
                        <Td className="whitespace-nowrap">{coachLabel(net, r.bus_code)}</Td>
                        <Td className="whitespace-nowrap">{r.category}</Td>
                        <Td className="text-muted">{r.note}</Td>
                        <Td num>{inr(r.amount)}</Td>
                        <Td className="w-[1%] whitespace-nowrap py-1.5">
                          <details className="group">
                            <summary className="flex h-11 cursor-pointer list-none items-center text-[14px] font-medium text-danger [&::-webkit-details-marker]:hidden">
                              <span className="group-open:hidden">Delete</span>
                              <span className="hidden group-open:inline">Keep it</span>
                              <span className="sr-only"> expense: {what}</span>
                            </summary>
                            <form action={deleteExpense} className="mt-1.5 pb-1">
                              <input type="hidden" name="id" value={r.id} />
                              <button type="submit" className="btn btn-danger h-11 px-3 text-[14px]">
                                Confirm delete<span className="sr-only">: {what}</span>
                              </button>
                            </form>
                          </details>
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
            <Pagination path={PATH} params={params} page={list.page} pageCount={pageCount} />
          </>
        ) : (
          <Empty>
            {filters ? (
              <>
                No expenses in {formatMonth(month)} match these filters.{" "}
                <Link href={pageHref(PATH, { month })} className="link">
                  Clear filters
                </Link>
              </>
            ) : (
              `No expenses for ${formatMonth(month)} yet.`
            )}
          </Empty>
        )}
      </Section>
    </>
  );
}
