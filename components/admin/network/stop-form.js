"use client";

import { useActionState } from "react";
import { submitTo } from "./submit";
import { CheckboxField, Field, FormFooter, describedBy } from "./parts";

/** initial: { code, name, lat, lng, sort, active }. editing: the stop code being edited, or "". */
export function StopForm({ action, initial, editing }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state?.values ?? initial;
  const e = state?.errors ?? {};
  const id = (name) => `stop-${name}`;
  const mapHint =
    "Used for the bus tracking map. On openstreetmap.org right-click the place and choose Show address to copy the numbers.";

  return (
    <form onSubmit={submitTo(formAction)} noValidate className="card p-4 sm:p-6">
      <input type="hidden" name="original" value={editing} />

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        {editing ? null : (
          <Field id={id("code")} label="Code" hint="2 to 5 capital letters, for example JMN. It cannot change later." error={e.code}>
            <input
              id={id("code")}
              name="code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={5}
              required
              defaultValue={v.code}
              className="field uppercase"
              {...describedBy(id("code"), { hint: true, error: e.code })}
            />
          </Field>
        )}
        <Field id={id("name")} label="Name" hint="As passengers know it, for example Jamnagar" error={e.name}>
          <input
            id={id("name")}
            name="name"
            type="text"
            autoComplete="off"
            maxLength={40}
            required
            defaultValue={v.name}
            className="field"
            {...describedBy(id("name"), { hint: true, error: e.name })}
          />
        </Field>
        <Field id={id("sort")} label="Order" hint="Lists show stops from the lowest number up" error={e.sort}>
          <input
            id={id("sort")}
            name="sort"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            defaultValue={v.sort}
            className="field tabular-nums"
            {...describedBy(id("sort"), { hint: true, error: e.sort })}
          />
        </Field>
      </div>

      <fieldset className="mt-6 min-w-0" aria-describedby={id("map-hint")}>
        <legend className="label">Map position (optional)</legend>
        <p id={id("map-hint")} className="meta -mt-1 mb-3 max-w-2xl">
          {mapHint} Fill in both numbers or leave both blank.
        </p>
        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
          <Field id={id("lat")} label="Latitude" error={e.lat}>
            <input
              id={id("lat")}
              name="lat"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="22.3039"
              defaultValue={v.lat ?? ""}
              className="field tabular-nums"
              {...describedBy(id("lat"), { error: e.lat })}
            />
          </Field>
          <Field id={id("lng")} label="Longitude" error={e.lng}>
            <input
              id={id("lng")}
              name="lng"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="70.8022"
              defaultValue={v.lng ?? ""}
              className="field tabular-nums"
              {...describedBy(id("lng"), { error: e.lng })}
            />
          </Field>
        </div>
      </fieldset>

      <div className="mt-5">
        <CheckboxField
          id={id("active")}
          label="Active"
          hint="Only active stops can be added to a timing and get fares."
          error={e.active}
          defaultChecked={v.active}
        />
      </div>

      <FormFooter
        state={state}
        pending={pending}
        label={editing ? "Save stop" : "Add stop"}
        pendingLabel="Saving"
        cancelHref="/admin/stops"
      />
    </form>
  );
}
