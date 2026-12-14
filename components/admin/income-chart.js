"use client";

// Grouped column chart: daily net income (action blue) vs daily expenses (muted gray).
// Hover or focus + arrow keys show a day's values; the table under the chart lists every value.
import { useEffect, useRef, useState } from "react";
import { Table, TableWrap, Td, Th } from "./ui";

const PLOT_H = 220;
const M = { top: 12, right: 8, bottom: 30, left: 56 };
const MIN_W = 560;
const GAP = 2; // surface gap between the two bars of a day

function groupDigits(n) {
  const s = String(Math.abs(Math.round(n)));
  if (s.length <= 3) return s;
  return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + s.slice(-3);
}
const money = (n) => (n < 0 ? "−₹" : "₹") + groupDigits(n);
const trim1 = (x) => String(Math.round(x * 10) / 10);
function axisMoney(n) {
  const a = Math.abs(n);
  const s = a >= 100000 ? trim1(a / 100000) + "L" : a >= 1000 ? trim1(a / 1000) + "K" : String(a);
  return (n < 0 ? "−₹" : "₹") + s;
}

function niceStep(range, count = 4) {
  const raw = range / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

/** Bar from baseline y0 to data end y1, 4px rounded at the data end only. */
function barPath(x, w, y0, y1) {
  const h = Math.abs(y1 - y0);
  if (h < 0.5 || w <= 0) return null;
  const r = Math.min(4, w / 2, h);
  const s = y1 < y0 ? 1 : -1; // 1 = grows up
  return `M${x},${y0}V${y1 + s * r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + s * r}V${y0}Z`;
}

export function IncomeChart({ days }) {
  const scrollRef = useRef(null);
  const [width, setWidth] = useState(760);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(MIN_W, Math.floor(entry.contentRect.width))));
    ro.observe(el);
    el.scrollLeft = el.scrollWidth; // newest days first in view on small screens
    return () => ro.disconnect();
  }, []);

  const n = days.length;
  const values = days.flatMap((d) => [d.net, d.expenses]);
  const maxV = Math.max(1, ...values);
  const minV = Math.min(0, ...values);
  const step = niceStep(maxV - minV);
  const top = Math.ceil(maxV / step) * step;
  const bottom = Math.floor(minV / step) * step;
  const ticks = [];
  for (let v = bottom; v <= top + step / 2; v += step) ticks.push(v);

  const plotW = width - M.left - M.right;
  const slot = plotW / Math.max(n, 1);
  const barW = Math.max(2, Math.min(12, (slot - Math.max(3, slot * 0.3) - GAP) / 2));
  const y = (v) => M.top + ((top - v) / (top - bottom)) * PLOT_H;
  const y0 = y(0);
  const totalH = M.top + PLOT_H + M.bottom;

  const totals = days.reduce((t, d) => ({ net: t.net + d.net, expenses: t.expenses + d.expenses }), { net: 0, expenses: 0 });

  function keepInView(i) {
    const el = scrollRef.current;
    if (!el) return;
    const cx = M.left + (i + 0.5) * slot;
    if (cx < el.scrollLeft + 32 || cx > el.scrollLeft + el.clientWidth - 32) el.scrollLeft = cx - el.clientWidth / 2;
  }

  function onKeyDown(e) {
    const cur = active ?? n - 1;
    let next = null;
    if (e.key === "ArrowLeft") next = Math.max(0, cur - 1);
    else if (e.key === "ArrowRight") next = Math.min(n - 1, cur + 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else if (e.key === "Escape") {
      setActive(null);
      return;
    }
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    keepInView(next);
  }

  function onPointerMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - M.left) / slot);
    setActive(i >= 0 && i < n ? i : null);
  }

  const a = active !== null ? days[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(M.left + (active + 0.5) * slot - 90, 0), width - 180) : 0;

  return (
    <figure>
      <figcaption className="sr-only">
        Daily net income and expenses for the last {n} days. Use the left and right arrow keys on the chart to read each
        day. The table under the chart lists every value.
      </figcaption>
      <ul className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-[14px]" aria-label="Legend and totals">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-3 w-3 rounded-[3px] bg-action" />
          Net income <span className="font-medium">{money(totals.net)}</span>
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-3 w-3 rounded-[3px] bg-muted" />
          Expenses <span className="font-medium">{money(totals.expenses)}</span>
        </li>
      </ul>

      <div ref={scrollRef} className="relative overflow-x-auto">
        <div className="relative" style={{ width }}>
          <svg
            width={width}
            height={totalH}
            role="img"
            aria-label={`Column chart of daily net income and expenses, ${days[0]?.label} to ${days[n - 1]?.label}`}
            tabIndex={0}
            className="block rounded-sm"
            onPointerMove={onPointerMove}
            onPointerDown={onPointerMove}
            onPointerLeave={() => setActive(null)}
            onKeyDown={onKeyDown}
            onFocus={() => setActive((v) => v ?? n - 1)}
            onBlur={() => setActive(null)}
          >
            {/* hover band */}
            {active !== null ? (
              <rect
                x={M.left + active * slot}
                y={M.top}
                width={slot}
                height={PLOT_H}
                className="text-surface"
                fill="currentColor"
                opacity="0.7"
              />
            ) : null}

            {/* grid and y axis */}
            {ticks.map((v) => (
              <g key={v}>
                <line
                  x1={M.left}
                  x2={width - M.right}
                  y1={y(v)}
                  y2={y(v)}
                  stroke="currentColor"
                  strokeWidth="1"
                  className={v === 0 ? "text-line-strong" : "text-line"}
                  shapeRendering="crispEdges"
                />
                <text
                  x={M.left - 10}
                  y={y(v)}
                  dy="0.32em"
                  textAnchor="end"
                  fontSize="12"
                  fill="currentColor"
                  className="text-muted tabular-nums"
                >
                  {axisMoney(v)}
                </text>
              </g>
            ))}

            {/* bars */}
            {days.map((d, i) => {
              const gx = M.left + i * slot + (slot - (2 * barW + GAP)) / 2;
              const net = barPath(gx, barW, y0, y(d.net));
              const exp = barPath(gx + barW + GAP, barW, y0, y(d.expenses));
              return (
                <g key={d.date}>
                  {net ? <path d={net} fill="currentColor" className="text-action" /> : null}
                  {exp ? <path d={exp} fill="currentColor" className="text-muted" /> : null}
                </g>
              );
            })}

            {/* x axis: one label a week, ending on the latest day */}
            {days.map((d, i) =>
              (n - 1 - i) % 7 === 0 ? (
                <text
                  key={d.date}
                  x={i === n - 1 ? M.left + (i + 1) * slot : M.left + (i + 0.5) * slot}
                  y={M.top + PLOT_H + 20}
                  textAnchor={i === n - 1 ? "end" : "middle"}
                  fontSize="12"
                  fill="currentColor"
                  className="text-muted"
                >
                  {d.short}
                </text>
              ) : null,
            )}
          </svg>

          {a ? (
            <div
              className="pointer-events-none absolute z-10 w-[180px] rounded-sm border border-line-strong bg-paper px-3 py-2 text-[13px]"
              style={{ left: tipLeft, top: M.top + 4 }}
              aria-hidden="true"
            >
              <p className="text-muted">{a.label}</p>
              <p className="mt-1 flex items-center gap-2">
                <span className="h-0.5 w-3 shrink-0 bg-action" />
                <span className="text-[15px] font-medium tabular-nums">{money(a.net)}</span>
                <span className="text-muted">Net income</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="h-0.5 w-3 shrink-0 bg-muted" />
                <span className="text-[15px] font-medium tabular-nums">{money(a.expenses)}</span>
                <span className="text-muted">Expenses</span>
              </p>
            </div>
          ) : null}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {a ? `${a.label}: net income ${money(a.net)}, expenses ${money(a.expenses)}` : ""}
      </p>

      <details className="mt-4">
        <summary className="link inline-flex min-h-11 cursor-pointer items-center text-[14px]">Show the numbers as a table</summary>
        <TableWrap label="Net income and expenses by day" className="mt-3 max-h-[420px] overflow-y-auto">
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th num>Net income</Th>
                <Th num>Expenses</Th>
                <Th num>Difference</Th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <Th scope="row">{d.label}</Th>
                  <Td num>{money(d.net)}</Td>
                  <Td num>{money(d.expenses)}</Td>
                  <Td num>{money(d.net - d.expenses)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </details>
    </figure>
  );
}
