"use client";

import { useActionState, useRef, useState } from "react";
import { submitTo } from "./submit";
import { Field, FormFooter, ICON_PATHS, IconButton, describedBy } from "./parts";

const MAX_RULES = 8;

function ruleText(rows, i) {
  const h = rows[i].minHours.trim();
  if (!/^\d+$/.test(h) || !/^\d+$/.test(rows[i].percent.trim())) return "";
  const higher = rows
    .map((r) => r.minHours.trim())
    .filter((x) => /^\d+$/.test(x) && Number(x) > Number(h))
    .map(Number)
    .sort((a, b) => a - b)[0];
  let when = `${h} to ${higher} hours before boarding`;
  if (higher == null) when = `${h} hours or more before boarding`;
  else if (Number(h) === 0) when = `less than ${higher} hours before boarding`;
  return `Cancelled ${when}: ${rows[i].percent.trim()}% back`;
}

/** initial: { phone, whatsapp, holdMinutes, bookingDaysAhead, maxSeatsPerBooking, gstRate, refundRules: [{ minHours, percent }] } */
export function SettingsForm({ action, initial }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state?.values ?? initial;
  const e = state?.errors ?? {};

  const nextId = useRef(initial.refundRules.length);
  const [rules, setRules] = useState(() =>
    initial.refundRules.map((r, i) => ({ id: i, minHours: String(r.minHours), percent: String(r.percent) })),
  );
  const [rulesEditedAfter, setRulesEditedAfter] = useState(null);
  const ruleErrors = rulesEditedAfter === state ? {} : (e.refundRows ?? {});

  function changeRules(fn) {
    setRules(fn);
    setRulesEditedAfter(state);
  }
  const setRule = (i, patch) => changeRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const addRule = () => {
    const newId = nextId.current++;
    changeRules((rs) => [...rs, { id: newId, minHours: "", percent: "" }]);
  };

  const id = (name) => `set-${name}`;
  const num = (name, label, hint, extra = {}) => (
    <Field id={id(name)} label={label} hint={hint} error={e[name]}>
      <input
        id={id(name)}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required
        defaultValue={v[name]}
        className="field tabular-nums"
        {...extra}
        {...describedBy(id(name), { hint, error: e[name] })}
      />
    </Field>
  );

  return (
    <form onSubmit={submitTo(formAction)} noValidate className="card p-4 sm:p-6">
      <section aria-labelledby="contact-title">
        <h2 id="contact-title" className="h3">
          Contact
        </h2>
        <p className="meta mt-0.5">Shown on the website, tickets and booking messages.</p>
        <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">
          <Field id={id("phone")} label="Phone" hint="10-digit mobile number, for example 92749 66262" error={e.phone}>
            <input
              id={id("phone")}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              required
              defaultValue={v.phone}
              className="field tabular-nums"
              {...describedBy(id("phone"), { hint: true, error: e.phone })}
            />
          </Field>
          <Field
            id={id("whatsapp")}
            label="WhatsApp number (optional)"
            hint="With the country code, for example 919274966262. Leave blank to use 91 and the phone number."
            error={e.whatsapp}
          >
            <input
              id={id("whatsapp")}
              name="whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              defaultValue={v.whatsapp}
              className="field tabular-nums"
              {...describedBy(id("whatsapp"), { hint: true, error: e.whatsapp })}
            />
          </Field>
        </div>
      </section>

      <section aria-labelledby="booking-title" className="mt-8 border-t border-line pt-6">
        <h2 id="booking-title" className="h3">
          Booking
        </h2>
        <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
          {num("holdMinutes", "Berth hold in minutes", "How long unpaid berths stay held. 5 to 30.")}
          {num("bookingDaysAhead", "Booking window in days", "How far ahead passengers can book. 1 to 90.")}
          {num("maxSeatsPerBooking", "Most berths in one booking", "1 to 10.")}
          {num("gstRate", "GST rate in %", "Included in the fares. 0 to 28.", { inputMode: "decimal" })}
        </div>
      </section>

      <section aria-labelledby="refund-title" className="mt-8 border-t border-line pt-6">
        <h2 id="refund-title" className="h3">
          Refund rules
        </h2>
        <p className="meta mt-0.5 max-w-2xl">
          A cancellation at least this many hours before boarding gets this share of the fare back. Keep a row for 0
          hours: it covers cancellations shortly before boarding.
        </p>
        {e.refundRules ? (
          <p id={id("refund-error")} className="field-error">
            {e.refundRules}
          </p>
        ) : null}
        <ol className="mt-4 flex flex-col gap-3">
          {rules.map((r, i) => {
            const re = ruleErrors[i] ?? {};
            const rid = (name) => id(`${name}-${r.id}`);
            const summary = ruleText(rules, i);
            return (
              <li key={r.id} className="rounded-md border border-line bg-paper p-3 sm:p-4">
                <div className="flex items-end gap-3">
                  <div className="grid min-w-0 flex-1 grid-cols-2 items-end gap-3 sm:flex-none sm:grid-cols-[200px_160px]">
                  <Field id={rid("hours")} label="Hours before boarding" error={re.minHours}>
                    <input
                      id={rid("hours")}
                      name="refund_hours"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={r.minHours}
                      onChange={(ev) => setRule(i, { minHours: ev.target.value })}
                      className="field tabular-nums"
                      {...describedBy(rid("hours"), { error: re.minHours })}
                    />
                  </Field>
                  <Field id={rid("percent")} label="Refund %" error={re.percent}>
                    <input
                      id={rid("percent")}
                      name="refund_percent"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={r.percent}
                      onChange={(ev) => setRule(i, { percent: ev.target.value })}
                      className="field tabular-nums"
                      {...describedBy(rid("percent"), { error: re.percent })}
                    />
                  </Field>
                  </div>
                  <div>
                    <IconButton
                      label={`Remove refund row ${i + 1}`}
                      path={ICON_PATHS.remove}
                      disabled={rules.length <= 1}
                      onClick={() => changeRules((rs) => rs.filter((_, j) => j !== i))}
                    />
                  </div>
                </div>
                {summary ? <p className="meta mt-2">{summary}</p> : null}
              </li>
            );
          })}
        </ol>
        <button type="button" className="btn btn-secondary mt-4" onClick={addRule} disabled={rules.length >= MAX_RULES}>
          Add refund row
        </button>
      </section>

      <FormFooter state={state} pending={pending} label="Save settings" pendingLabel="Saving settings" />
    </form>
  );
}
