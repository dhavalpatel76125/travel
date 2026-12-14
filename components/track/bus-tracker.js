"use client";

import { useMemo, useSyncExternalStore } from "react";
import { addDays, formatDate, formatTime, istInstant, todayIST } from "@/lib/trips";
import { LiveMap } from "./live-map";

// Clock for the estimate: re-reads every 5 s, changes value every 30 s (no setState in effects).
const STEP_MS = 30_000;
function subscribeClock(onChange) {
  const id = setInterval(onChange, 5_000);
  return () => clearInterval(id);
}
const getClock = () => Math.floor(Date.now() / STEP_MS) * STEP_MS;
const getServerClock = () => null;

/** Timetable-based position: before the first stop, between two stops (linear), or at the last stop. */
export function estimatePosition(stops, now) {
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (now < first.at) return { phase: "before", lat: first.lat, lng: first.lng, passed: -1, next: 0 };
  if (now >= last.at) return { phase: "after", lat: last.lat, lng: last.lng, passed: stops.length - 1, next: -1 };
  let i = 0;
  while (i < stops.length - 2 && now >= stops[i + 1].at) i += 1;
  const a = stops[i];
  const b = stops[i + 1];
  const f = (now - a.at) / (b.at - a.at);
  return {
    phase: "moving",
    lat: a.lat + (b.lat - a.lat) * f,
    lng: a.lng + (b.lng - a.lng) * f,
    passed: i,
    next: i + 1,
  };
}

function onDay(date) {
  return date === todayIST() ? "today" : `on ${formatDate(date)}`;
}

function statusText(stops, pos) {
  if (!pos) return "Working out where the bus is.";
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (pos.phase === "before") return `Leaves ${first.name} at ${formatTime(first.time)} ${onDay(first.date)}.`;
  if (pos.phase === "after") return `Reached ${last.name} at ${formatTime(last.time)} ${onDay(last.date)}.`;
  const a = stops[pos.passed];
  const b = stops[pos.next];
  return `On the way from ${a.name} to ${b.name}. Next stop: ${b.name} at ${formatTime(b.time)}.`;
}

const STATE_STYLE = {
  Passed: { dot: "border-ink bg-ink", text: "text-muted" },
  Next: { dot: "border-action bg-action", text: "text-action" },
  Upcoming: { dot: "border-line-strong bg-paper", text: "text-muted" },
};

/**
 * `stops`: the service's stops in order, from the server: [{ code, name, lat, lng, time, day }].
 * Stops without lat / lng stay in the stop list but are left off the map.
 */
export function BusTracker({ stops: route, tripDate, fromStop, toStop }) {
  const stops = useMemo(
    () =>
      (route ?? []).map((s) => ({
        ...s,
        date: addDays(tripDate, s.day),
        at: istInstant(tripDate, s.time, s.day).getTime(),
      })),
    [route, tripDate],
  );
  // Only stops with coordinates go on the map (a route needs at least two).
  const mapStops = useMemo(
    () => stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)),
    [stops],
  );
  const showMap = mapStops.length >= 2;

  const now = useSyncExternalStore(subscribeClock, getClock, getServerClock);
  if (!stops.length) return null;

  const pos = now === null ? null : estimatePosition(stops, now);
  const mapPos = now === null || !showMap ? null : estimatePosition(mapStops, now);
  const bus = mapPos ? { lat: mapPos.lat, lng: mapPos.lng } : null;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-8">
        <p role="status" className="mb-4 text-[17px] font-medium">
          {statusText(stops, pos)}
        </p>
        {showMap ? (
          <LiveMap
            stops={mapStops}
            bus={bus}
            fromStop={fromStop}
            toStop={toStop}
            label={`Map of the ${stops[0].name} to ${stops[stops.length - 1].name} route with the estimated bus position`}
          />
        ) : null}
      </div>

      <section aria-labelledby="stops-heading" className="lg:col-span-4">
        <h2 id="stops-heading" className="h3">
          Stops
        </h2>
        <ol className="mt-4">
          {stops.map((s, i) => {
            const state = !pos ? null : i <= pos.passed ? "Passed" : i === pos.next ? "Next" : "Upcoming";
            const style = STATE_STYLE[state ?? "Upcoming"];
            const isLast = i === stops.length - 1;
            return (
              <li key={s.code} className="relative flex gap-4 pb-6 last:pb-0">
                {!isLast ? (
                  <span aria-hidden="true" className="absolute top-5 bottom-0 left-[7px] w-px bg-line-strong" />
                ) : null}
                <span
                  aria-hidden="true"
                  className={`relative mt-1 size-4 shrink-0 rounded-full border-2 ${style.dot}`}
                />
                <div className="min-w-0">
                  <p className="font-medium">{s.name}</p>
                  <p className="meta">
                    {formatTime(s.time)}, {formatDate(s.date)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {state ? <span className={`text-[13px] font-medium ${style.text}`}>{state}</span> : null}
                    {s.code === fromStop ? (
                      <span className="pill bg-action-soft text-action">Your boarding point</span>
                    ) : null}
                    {s.code === toStop ? <span className="pill bg-action-soft text-action">Your drop point</span> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
