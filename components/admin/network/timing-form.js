"use client";

import { useActionState, useRef, useState } from "react";
import { submitTo } from "./submit";
import { WEEKDAYS } from "@/lib/trips";
import { CheckboxField, Field, FormFooter, ICON_PATHS, IconButton, describedBy } from "./parts";

const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const DAY_OPTIONS = [
  { value: "0", label: "+0 same day" },
  { value: "1", label: "+1 next day" },
  { value: "2", label: "+2 days later" },
];
const MAX_STOPS = 12;

/**
 * initial: { code, bus_code, shift, active, days: [0-6], stops: [{ stop, time, day }] }
 * editing: the timing code being edited, or "".
 * buses / stops: [{ code, name, active }] to choose from.
 * locked: future bookings exist, so the stops and their order cannot change (times and days can).
 */
export function TimingForm({ action, initial, editing, buses, stops, locked }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state?.values ?? initial;
  const e = state?.errors ?? {};

  const nextId = useRef(initial.stops.length);
  const [rows, setRows] = useState(() =>
    initial.stops.map((s, i) => ({ id: i, stop: s.stop, time: s.time, day: String(s.day ?? 0) })),
  );
  const [days, setDays] = useState(() => new Set(initial.days));
  // Row errors belong to the rows as they were submitted; hide them once the rows change.
  const [rowsEditedAfter, setRowsEditedAfter] = useState(null);
  const rowsEdited = rowsEditedAfter === state;
  const rowErrors = rowsEdited ? {} : (e.rows ?? {});
  const stopsError = rowsEdited ? null : e.stops;

  function changeRows(fn) {
    setRows(fn);
    setRowsEditedAfter(state);
  }
  const setRow = (i, patch) => changeRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i, by) =>
    changeRows((rs) => {
      const next = [...rs];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const remove = (i) => changeRows((rs) => rs.filter((_, j) => j !== i));
  const add = () => {
    const newId = nextId.current++;
    changeRows((rs) => [...rs, { id: newId, stop: "", time: "", day: rs[rs.length - 1]?.day ?? "0" }]);
  };

  const toggleDay = (d) =>
    setDays((prev) => {
      const next = new Set(prev);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      return next;
    });

  const stopName = (code) => stops.find((s) => s.code === code)?.name ?? code;
  const id = (name) => `timing-${name}`;
  const chip =
    "inline-flex h-11 cursor-pointer items-center gap-2 rounded-sm border border-line-strong bg-paper px-3 text-[15px] font-medium has-[:checked]:border-action has-[:checked]:bg-action-soft has-[:checked]:text-action";

  return (
    <form onSubmit={submitTo(formAction)} noValidate className="card p-4 sm:p-6">
      <input type="hidden" name="original" value={editing} />

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        {editing ? null : (
          <Field id={id("code")} label="Code" hint="2 to 12 capital letters or digits, for example LD301" error={e.code}>
            <input
              id={id("code")}
              name="code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={12}
              required
              defaultValue={v.code}
              className="field uppercase"
              {...describedBy(id("code"), { hint: true, error: e.code })}
            />
          </Field>
        )}
        <Field id={id("bus")} label="Bus" error={e.bus_code}>
          <select
            id={id("bus")}
            name="bus_code"
            required
            defaultValue={v.bus_code}
            className="field"
            {...describedBy(id("bus"), { error: e.bus_code })}
          >
            <option value="" disabled>
              Choose a bus
            </option>
            {buses.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name} ({b.code}){b.active ? "" : ", inactive"}
              </option>
            ))}
          </select>
        </Field>
        <Field id={id("shift")} label="Day or night" error={e.shift}>
          <select
            id={id("shift")}
            name="shift"
            defaultValue={v.shift}
            className="field"
            {...describedBy(id("shift"), { error: e.shift })}
          >
            <option value="day">Day</option>
            <option value="night">Night</option>
          </select>
        </Field>
      </div>

      <fieldset className="mt-6 min-w-0" aria-describedby={e.days ? id("days-error") : undefined}>
        <legend className="label">Runs on</legend>
        <p className="meta -mt-1 mb-2">The days the bus leaves its first stop.</p>
        <div className="flex flex-wrap gap-2">
          <label className={chip}>
            <input
              type="checkbox"
              className="h-4 w-4 accent-action"
              checked={days.size === 7}
              onChange={(ev) => setDays(new Set(ev.target.checked ? WEEK : []))}
            />
            Every day
          </label>
          <span aria-hidden="true" className="mx-1 hidden w-px self-stretch bg-line sm:block" />
          {WEEK.map((d) => (
            <label key={d} className={chip}>
              <input
                type="checkbox"
                name="days"
                value={d}
                className="h-4 w-4 accent-action"
                checked={days.has(d)}
                onChange={() => toggleDay(d)}
              />
              {WEEKDAYS[d]}
            </label>
          ))}
        </div>
        {e.days ? (
          <p id={id("days-error")} className="field-error">
            {e.days}
          </p>
        ) : null}
      </fieldset>

      <div className="mt-5">
        <CheckboxField
          id={id("active")}
          label="Active"
          hint="Only active timings are sold on the website."
          error={e.active}
          defaultChecked={v.active}
        />
      </div>

      <section aria-labelledby="stops-title" className="mt-8 border-t border-line pt-6">
        <h2 id="stops-title" className="h3">
          Stops
        </h2>
        <p className="meta mt-0.5">
          In travel order. Day is the number of days after the bus leaves its first stop: a stop reached after midnight
          is +1.
        </p>
        {locked ? (
          <p className="mt-3 rounded-sm bg-warn-soft px-4 py-3 text-[15px] text-warn">
            This timing has future bookings, so its stops and their order are fixed. You can still change the times and
            days.
          </p>
        ) : null}
        {stopsError ? (
          <p id={id("stops-error")} className="field-error">
            {stopsError}
          </p>
        ) : null}

        <ol className="mt-4 flex flex-col gap-3">
          {rows.map((r, i) => {
            const re = rowErrors[i] ?? {};
            const rid = (name) => id(`${name}-${r.id}`);
            const label = r.stop ? stopName(r.stop) : `stop ${i + 1}`;
            return (
              <li key={r.id} className="rounded-md border border-line bg-paper p-3 sm:p-4">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px_170px] lg:grid-cols-[minmax(0,1fr)_150px_170px_auto] lg:items-start">
                  <Field id={rid("stop")} label={`Stop ${i + 1}`} error={re.stop}>
                    {locked ? (
                      <>
                        <input type="hidden" name="stop_code" value={r.stop} />
                        <output id={rid("stop")} className="field flex items-center border-line bg-surface">
                          {stopName(r.stop)}
                        </output>
                      </>
                    ) : (
                      <select
                        id={rid("stop")}
                        name="stop_code"
                        value={r.stop}
                        onChange={(ev) => setRow(i, { stop: ev.target.value })}
                        className="field"
                        {...describedBy(rid("stop"), { error: re.stop })}
                      >
                        <option value="" disabled>
                          Choose a stop
                        </option>
                        {stops.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.name}
                            {s.active ? "" : " (inactive)"}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                  <Field id={rid("time")} label="Time" error={re.time}>
                    <input
                      id={rid("time")}
                      name="stop_time"
                      type="time"
                      required
                      value={r.time}
                      onChange={(ev) => setRow(i, { time: ev.target.value })}
                      className="field tabular-nums"
                      {...describedBy(rid("time"), { error: re.time })}
                    />
                  </Field>
                  <Field id={rid("day")} label="Day" error={re.day}>
                    <select
                      id={rid("day")}
                      name="stop_day"
                      value={r.day}
                      onChange={(ev) => setRow(i, { day: ev.target.value })}
                      className="field"
                      {...describedBy(rid("day"), { error: re.day })}
                    >
                      {DAY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {locked ? null : (
                    <div className="flex gap-2 sm:col-span-3 lg:col-span-1 lg:pt-[26px]">
                      <IconButton label={`Move ${label} up`} path={ICON_PATHS.up} disabled={i === 0} onClick={() => move(i, -1)} />
                      <IconButton
                        label={`Move ${label} down`}
                        path={ICON_PATHS.down}
                        disabled={i === rows.length - 1}
                        onClick={() => move(i, 1)}
                      />
                      <IconButton
                        label={`Remove ${label}`}
                        path={ICON_PATHS.remove}
                        disabled={rows.length <= 2}
                        onClick={() => remove(i)}
                      />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {locked ? null : (
          <button
            type="button"
            className="btn btn-secondary mt-4"
            onClick={add}
            disabled={rows.length >= MAX_STOPS}
          >
            Add stop
          </button>
        )}
      </section>

      <FormFooter
        state={state}
        pending={pending}
        label={editing ? "Save timing" : "Add timing"}
        pendingLabel="Saving"
        cancelHref="/admin/timings"
      />
    </form>
  );
}
