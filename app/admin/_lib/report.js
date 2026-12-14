import "server-only";
// Monthly profit and loss, shared by the reports page and its CSV download.
// Works for any network: income is grouped by the timing code stored on each booking, and a timing's income goes
// to the coach that runs it now. Timings or coaches that were switched off or deleted still show, labelled.
import { EXPENSE_CATEGORIES } from "@/lib/config";
import { getNetwork } from "@/lib/network";
import { getService, stopName, todayIST } from "@/lib/trips";
import { loadMonthLedger } from "./data";
import { coachLabel, monthEnd, monthStart, timingFlag } from "./format";

export async function buildMonthReport(month) {
  const today = todayIST();
  const from = monthStart(month);
  const to = monthEnd(month);
  const [net, ledger] = await Promise.all([getNetwork(), loadMonthLedger(month)]);

  // Days that have happened (the current month stops at today), plus any later day with an entry,
  // so the daily rows always add up to the month's totals.
  const days = ledger.days.filter((d) => d.date <= today || d.revenue || d.refunds || d.expenses);
  const sum = (k) => ledger.days.reduce((n, d) => n + d[k], 0);
  const revenue = sum("revenue");
  const refunds = sum("refunds");
  const netIncome = revenue - refunds;

  // ----- expenses by category and by coach (null bus_code = office) -----
  const byCategory = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, 0]));
  const busExpenses = {};
  let officeExpenses = 0;
  for (const e of ledger.expenses) {
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
    if (e.bus_code) busExpenses[e.bus_code] = (busExpenses[e.bus_code] ?? 0) + e.amount;
    else officeExpenses += e.amount;
  }
  const expenses = Object.values(byCategory).reduce((n, v) => n + v, 0);

  // ----- income by timing: every active timing, plus any other code that has money this month -----
  const codes = new Set(net.services.filter((s) => s.active).map((s) => s.code));
  for (const code of Object.keys(ledger.byService)) codes.add(code);
  const services = [...codes]
    .map((code) => {
      const s = getService(net, code);
      const r = ledger.byService[code] ?? { revenue: 0, refunds: 0 };
      const first = s?.stops[0];
      const last = s?.stops[s.stops.length - 1];
      return {
        code,
        busCode: s?.bus_code ?? null,
        busName: s ? coachLabel(net, s.bus_code) : null,
        shift: s?.shift ?? null,
        route: s ? `${stopName(net, first.stop)} to ${stopName(net, last.stop)}` : null,
        flag: timingFlag(net, s),
        revenue: r.revenue,
        refunds: r.refunds,
        net: r.revenue - r.refunds,
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));

  // ----- by coach: every active bus, plus any bus code with income or expenses (inactive or deleted ones labelled) -----
  const busCodes = new Set(net.buses.filter((b) => b.active).map((b) => b.code));
  for (const s of services) if (s.busCode && (s.revenue || s.refunds)) busCodes.add(s.busCode);
  for (const code of Object.keys(busExpenses)) busCodes.add(code);
  const order = (code) => {
    const i = net.buses.findIndex((b) => b.code === code);
    return i === -1 ? net.buses.length : i;
  };
  const coaches = [...busCodes]
    .sort((a, b) => order(a) - order(b) || a.localeCompare(b, "en", { numeric: true }))
    .map((code) => {
      const own = services.filter((s) => s.busCode === code);
      const income = own.reduce((n, s) => n + s.net, 0);
      const spent = busExpenses[code] ?? 0;
      return {
        code,
        name: coachLabel(net, code),
        services: own.filter((s) => s.revenue || s.refunds || !s.flag).map((s) => s.code),
        income,
        expenses: spent,
        profit: income - spent,
      };
    });
  // Income on timings that no longer exist cannot be put on a coach.
  const orphan = services.filter((s) => !s.busCode && (s.revenue || s.refunds));
  const unassigned = orphan.length
    ? { codes: orphan.map((s) => s.code), income: orphan.reduce((n, s) => n + s.net, 0) }
    : null;

  const rate = Number(net.settings.gstRate) || 0;
  const gst = rate > 0 ? Math.round((netIncome * rate) / (100 + rate)) : 0;

  return {
    month,
    from,
    to,
    today,
    isCurrent: today >= from && today <= to,
    isFuture: today < from,
    days,
    revenue,
    refunds,
    net: netIncome,
    byCategory,
    expenses,
    profit: netIncome - expenses,
    services,
    coaches,
    unassigned,
    officeExpenses,
    gst: { rate, included: gst, taxable: netIncome - gst },
  };
}
