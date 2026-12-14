"use client";

import { useActionState } from "react";
import { cn } from "@/lib/utils";

function Field({ id, label, error, className, children }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** coaches: [{ value, label }] from coachOptions(net): every bus, active ones first, then Office (value ""). */
export function ExpenseForm({ action, categories, coaches, defaultDate }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state?.values ?? {};
  const e = state?.errors ?? {};
  const aria = (name) =>
    e[name] ? { "aria-invalid": "true", "aria-describedby": `x-${name}-error` } : {};

  return (
    // key: remount with the returned values after each submit, so the selects never fall back to their first option
    <form key={JSON.stringify(state ?? {})} action={formAction} noValidate>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[170px_150px_1fr_150px_1.3fr]">
        <Field id="x-spent_on" label="Date" error={e.spent_on}>
          <input
            id="x-spent_on"
            name="spent_on"
            type="date"
            required
            defaultValue={v.spent_on ?? defaultDate}
            className="field"
            {...aria("spent_on")}
          />
        </Field>
        <Field id="x-bus_code" label="Coach" error={e.bus_code}>
          <select id="x-bus_code" name="bus_code" defaultValue={v.bus_code ?? coaches[0]?.value ?? ""} className="field" {...aria("bus_code")}>
            {coaches.map((c) => (
              <option key={c.value || "office"} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="x-category" label="Category" error={e.category}>
          <select id="x-category" name="category" required defaultValue={v.category ?? ""} className="field" {...aria("category")}>
            <option value="" disabled>
              Choose a category
            </option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field id="x-amount" label="Amount in ₹" error={e.amount}>
          <input
            id="x-amount"
            name="amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            defaultValue={v.amount ?? ""}
            className="field tabular-nums"
            {...aria("amount")}
          />
        </Field>
        <Field id="x-note" label="Note (optional)" error={e.note} className="sm:col-span-2 xl:col-span-1">
          <input
            id="x-note"
            name="note"
            type="text"
            maxLength={200}
            autoComplete="off"
            defaultValue={v.note ?? ""}
            className="field"
            {...aria("note")}
          />
        </Field>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Adding expense" : "Add expense"}
        </button>
        <p role="status" className={cn("text-[14px]", state?.error ? "text-danger" : "text-ok")}>
          {state?.error ?? (state?.ok ? state.message : "")}
        </p>
      </div>
    </form>
  );
}
