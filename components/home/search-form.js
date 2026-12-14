"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { addDays, todayIST } from "@/lib/trips";
import { cn } from "@/lib/utils";

const SAME_STOP_ERROR = "Pick a different stop for To";

// Re-read "today" (India time) when the tab regains focus, so a page left open overnight is not stale.
function subscribeToFocus(onChange) {
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}
const serverToday = () => "";

/**
 * Bus search: From, To, Date of travel -> GET /search?from=RJT&to=STV&date=YYYY-MM-DD.
 * `stops` = the active stops in order ([{ code, name }]); `daysAhead` = settings.bookingDaysAhead.
 * The date's default, min and max are worked out in the browser; the server renders them empty.
 */
export function SearchForm({ id = "book", stops = [], daysAhead = 0, defaultFrom = "", defaultTo = "", defaultDate = "", className }) {
  const uid = useId();
  const fromId = `${uid}-from`;
  const toId = `${uid}-to`;
  const dateId = `${uid}-date`;
  const errorId = `${uid}-to-error`;

  const today = useSyncExternalStore(subscribeToFocus, todayIST, serverToday);
  const lastDay = today ? addDays(today, daysAhead) : "";

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [picked, setPicked] = useState(null); // null until the passenger touches the date
  const [blocked, setBlocked] = useState(false);
  const toRef = useRef(null);

  // Until the passenger picks a date: the given default if it is still bookable, else today.
  // After that, keep what they typed; the browser checks it against min and max on submit.
  const bookable = (d) => Boolean(d) && (!today || (d >= today && d <= lastDay));
  const date = picked ?? (bookable(defaultDate) ? defaultDate : today);
  const sameStop = blocked && from === to;

  function swap() {
    setFrom(to);
    setTo(from);
  }

  function onSubmit(e) {
    if (from === to) {
      e.preventDefault();
      setBlocked(true);
      toRef.current?.focus();
    }
  }

  return (
    <form id={id} action="/search" method="get" onSubmit={onSubmit} className={cn("grid gap-4", className)}>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-start">
        <div>
          <label htmlFor={fromId} className="label">
            From
          </label>
          <select id={fromId} name="from" className="field" value={from} onChange={(e) => setFrom(e.target.value)}>
            {stops.map((stop) => (
              <option key={stop.code} value={stop.code}>
                {stop.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={swap}
          aria-label="Swap from and to"
          className="btn btn-secondary h-11 w-11 justify-self-end px-0 sm:mt-[30px] sm:justify-self-auto"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="rotate-90 sm:rotate-0"
          >
            <path d="M4 7h12M13 4l3 3-3 3" />
            <path d="M16 13H4M7 10l-3 3 3 3" />
          </svg>
        </button>

        <div>
          <label htmlFor={toId} className="label">
            To
          </label>
          <select
            ref={toRef}
            id={toId}
            name="to"
            className="field"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-invalid={sameStop || undefined}
            aria-describedby={sameStop ? errorId : undefined}
          >
            {stops.map((stop) => (
              <option key={stop.code} value={stop.code}>
                {stop.name}
              </option>
            ))}
          </select>
          {sameStop && (
            <p id={errorId} role="alert" className="field-error">
              {SAME_STOP_ERROR}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label htmlFor={dateId} className="label">
            Date of travel
          </label>
          <input
            id={dateId}
            type="date"
            name="date"
            className="field"
            value={date}
            min={today || undefined}
            max={lastDay || undefined}
            required
            onChange={(e) => setPicked(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-lg w-full sm:w-auto">
          Find buses
        </button>
      </div>
    </form>
  );
}
