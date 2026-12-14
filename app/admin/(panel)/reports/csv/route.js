import { isAdmin } from "@/lib/admin-auth";
import { isDbConfigured } from "@/lib/db";
import { buildMonthReport } from "@/app/admin/_lib/report";
import { currentMonth, isMonth } from "@/app/admin/_lib/format";

export const dynamic = "force-dynamic";

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request) {
  if (!(await isAdmin())) return new Response("Log in to the admin panel first.", { status: 401 });
  if (!isDbConfigured()) return new Response("The database is not set up.", { status: 503 });

  const param = request.nextUrl.searchParams.get("month");
  const month = isMonth(param) ? param : currentMonth();
  const r = await buildMonthReport(month);

  // ----- by day -----
  const lines = [["Date", "Bookings confirmed", "Berths sold", "Revenue (INR)", "Refunds (INR)", "Net income (INR)", "Expenses (INR)", "Profit (INR)"]];
  const total = { bookings: 0, berths: 0, revenue: 0, refunds: 0, net: 0, expenses: 0, profit: 0 };
  for (const d of r.days) {
    lines.push([d.date, d.bookings, d.berths, d.revenue, d.refunds, d.net, d.expenses, d.profit]);
    for (const k of Object.keys(total)) total[k] += d[k];
  }
  lines.push(["Total", total.bookings, total.berths, total.revenue, total.refunds, total.net, total.expenses, total.profit]);

  // ----- by coach -----
  lines.push([], ["Coach", "Timings", "Net income (INR)", "Expenses (INR)", "Profit (INR)"]);
  for (const c of r.coaches) lines.push([c.name, c.services.join(" "), c.income, c.expenses, c.profit]);
  if (r.unassigned) lines.push(["Deleted timings", r.unassigned.codes.join(" "), r.unassigned.income, 0, r.unassigned.income]);
  lines.push(["Office", "", 0, r.officeExpenses, -r.officeExpenses]);
  lines.push(["Total", "", r.net, r.expenses, r.profit]);

  // ----- by timing -----
  lines.push([], ["Timing", "Coach", "Route", "Shift", "Revenue (INR)", "Refunds (INR)", "Net income (INR)"]);
  for (const s of r.services) {
    lines.push([s.code + (s.flag ? ` (${s.flag})` : ""), s.busName ?? "", s.route ?? "", s.shift ?? "", s.revenue, s.refunds, s.net]);
  }

  // ----- expenses by category -----
  lines.push([], ["Expense category", "Amount (INR)"]);
  for (const [cat, amount] of Object.entries(r.byCategory)) lines.push([cat, amount]);
  lines.push(["Total", r.expenses]);

  // ----- GST -----
  lines.push(
    [],
    ["GST", "Amount (INR)"],
    ["Net income (GST included)", r.net],
    [`GST at ${r.gst.rate}%`, r.gst.included],
    ["Taxable value", r.gst.taxable],
  );

  const body = "﻿" + lines.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ld-report-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
