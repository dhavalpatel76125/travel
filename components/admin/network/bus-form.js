"use client";

import { useActionState, useState } from "react";
import { submitTo } from "./submit";
import { LAYOUTS } from "@/lib/config";
import { busDecks, busSeats, deckRows } from "@/lib/trips";
import { cn } from "@/lib/utils";
import { CheckboxField, Field, FormFooter, describedBy } from "./parts";

function rowsOf(s) {
  return /^\d+$/.test(String(s).trim()) ? Math.min(15, Number(s)) : 0;
}

function Berth({ code, blocked, onToggle }) {
  return (
    <button
      type="button"
      aria-pressed={blocked}
      aria-label={`Berth ${code}, not for sale`}
      onClick={() => onToggle(code)}
      className={cn(
        "flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-sm border text-[13px] font-medium leading-tight tabular-nums transition-colors sm:w-14",
        blocked
          ? "border-line-strong bg-surface text-muted line-through"
          : "border-line bg-paper text-ink hover:border-ink",
      )}
    >
      {code}
    </button>
  );
}

function BerthPreview({ bus, blocked, onToggle }) {
  const decks = busDecks(bus);
  if (!decks.length) return <p className="meta">Enter the number of rows to see the berths.</p>;
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {decks.map((deck) => {
        const rows = deckRows(bus, deck.id);
        const count = rows.reduce((n, r) => n + r.left.length + r.right.length, 0);
        return (
          <div key={deck.id} role="group" aria-label={`${deck.name} berths`} className="min-w-0">
            <p className="mb-1 text-[14px] font-medium">
              {deck.name} <span className="font-normal text-muted">· {count} berths</span>
            </p>
            <p className="meta mb-2">Front of the bus</p>
            <div className="grid gap-1.5">
              {rows.map((r, i) => (
                <div key={i} className="flex gap-1.5">
                  <div className="flex gap-1.5">
                    {r.left.map((c) => (
                      <Berth key={c} code={c} blocked={blocked.has(c)} onToggle={onToggle} />
                    ))}
                  </div>
                  <span aria-hidden="true" className="w-4 shrink-0 sm:w-8" />
                  <div className="flex gap-1.5">
                    {r.right.map((c) => (
                      <Berth key={c} code={c} blocked={blocked.has(c)} onToggle={onToggle} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * initial: { code, name, model, reg_no, layout, lower_rows, upper_rows, lower_extra, active, blocked[] }
 * editing: the bus code being edited, or "" for a new bus.
 */
export function BusForm({ action, initial, editing }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state?.values ?? initial;
  const e = state?.errors ?? {};

  const [layout, setLayout] = useState(initial.layout);
  const [lowerRows, setLowerRows] = useState(String(initial.lower_rows));
  const [upperRows, setUpperRows] = useState(String(initial.upper_rows));
  const [blocked, setBlocked] = useState(() => new Set(initial.blocked ?? []));

  const bus = { layout: LAYOUTS[layout] ? layout : "1+2", lower_rows: rowsOf(lowerRows), upper_rows: rowsOf(upperRows), blocked: [] };
  const seats = busSeats(bus);
  const blockedOnBus = seats.filter((c) => blocked.has(c));

  function toggle(code) {
    setBlocked((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  const id = (name) => `bus-${name}`;

  return (
    <form onSubmit={submitTo(formAction)} noValidate className="card p-4 sm:p-6">
      <input type="hidden" name="original" value={editing} />
      {blockedOnBus.map((c) => (
        <input key={c} type="hidden" name="blocked" value={c} />
      ))}

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
        {editing ? null : (
          <Field id={id("code")} label="Code" hint="Short and unique, for example C3. It cannot change later." error={e.code}>
            <input
              id={id("code")}
              name="code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={10}
              required
              defaultValue={v.code}
              className="field uppercase"
              {...describedBy(id("code"), { hint: true, error: e.code })}
            />
          </Field>
        )}
        <Field id={id("name")} label="Name" error={e.name}>
          <input
            id={id("name")}
            name="name"
            type="text"
            autoComplete="off"
            maxLength={40}
            required
            defaultValue={v.name}
            className="field"
            {...describedBy(id("name"), { error: e.name })}
          />
        </Field>
        <Field id={id("model")} label="Model" error={e.model}>
          <input
            id={id("model")}
            name="model"
            type="text"
            autoComplete="off"
            maxLength={60}
            required
            defaultValue={v.model}
            className="field"
            {...describedBy(id("model"), { error: e.model })}
          />
        </Field>
        <Field id={id("reg_no")} label="Registration number (optional)" hint="For example GJ 03 AB 1234" error={e.reg_no}>
          <input
            id={id("reg_no")}
            name="reg_no"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            defaultValue={v.reg_no ?? ""}
            className="field uppercase"
            {...describedBy(id("reg_no"), { hint: true, error: e.reg_no })}
          />
        </Field>

        <Field id={id("layout")} label="Layout" hint="Berths in a row: left of the aisle + right" error={e.layout}>
          <select
            id={id("layout")}
            name="layout"
            value={layout}
            onChange={(ev) => setLayout(ev.target.value)}
            className="field"
            {...describedBy(id("layout"), { hint: true, error: e.layout })}
          >
            {Object.entries(LAYOUTS).map(([value, l]) => (
              <option key={value} value={value}>
                {l.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id={id("lower_rows")} label="Lower deck rows" hint="0 to 15" error={e.lower_rows}>
          <input
            id={id("lower_rows")}
            name="lower_rows"
            type="number"
            inputMode="numeric"
            min="0"
            max="15"
            step="1"
            required
            value={lowerRows}
            onChange={(ev) => setLowerRows(ev.target.value)}
            className="field tabular-nums"
            {...describedBy(id("lower_rows"), { hint: true, error: e.lower_rows })}
          />
        </Field>
        <Field id={id("upper_rows")} label="Upper deck rows" hint="0 to 15" error={e.upper_rows}>
          <input
            id={id("upper_rows")}
            name="upper_rows"
            type="number"
            inputMode="numeric"
            min="0"
            max="15"
            step="1"
            required
            value={upperRows}
            onChange={(ev) => setUpperRows(ev.target.value)}
            className="field tabular-nums"
            {...describedBy(id("upper_rows"), { hint: true, error: e.upper_rows })}
          />
        </Field>
        <Field
          id={id("lower_extra")}
          label="Extra fare for a lower berth in ₹"
          hint="Added to the fare of every lower deck berth. 0 to 5000."
          error={e.lower_extra}
        >
          <input
            id={id("lower_extra")}
            name="lower_extra"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            defaultValue={v.lower_extra}
            className="field tabular-nums"
            {...describedBy(id("lower_extra"), { hint: true, error: e.lower_extra })}
          />
        </Field>
      </div>

      <div className="mt-5">
        <CheckboxField
          id={id("active")}
          label="Active"
          hint="Only active buses can run a timing."
          error={e.active}
          defaultChecked={v.active}
        />
      </div>

      <section aria-labelledby="berths-title" className="mt-8 border-t border-line pt-6">
        <h2 id="berths-title" className="h3">
          Berths
        </h2>
        <p className="meta mt-0.5">
          Click a berth to mark it not for sale, for a staff seat or a broken berth. Click it again to sell it.
        </p>
        <p aria-live="polite" className="mt-3 font-medium">
          {seats.length} {seats.length === 1 ? "berth" : "berths"}
          {blockedOnBus.length ? `, ${blockedOnBus.length} not for sale` : seats.length ? ", all for sale" : ""}
        </p>
        {e.blocked ? (
          <p id={id("blocked-error")} className="field-error">
            {e.blocked}
          </p>
        ) : null}
        <div className="mt-2 mb-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-[4px] border border-line bg-paper" />
            For sale
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-[4px] border border-line-strong bg-surface" />
            Not for sale (crossed out)
          </span>
        </div>
        <BerthPreview bus={bus} blocked={blocked} onToggle={toggle} />
      </section>

      <FormFooter
        state={state}
        pending={pending}
        label={editing ? "Save bus" : "Add bus"}
        pendingLabel="Saving"
        cancelHref="/admin/buses"
      />
    </form>
  );
}
