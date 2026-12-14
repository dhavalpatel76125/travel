"use client";

import { useActionState, useState } from "react";

export function CancelForm({ action, pnr, amount, defaultRefund, hint }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [confirming, setConfirming] = useState(false);
  const fieldError = state?.fieldError;

  return (
    <form action={formAction} noValidate className="max-w-md">
      <input type="hidden" name="pnr" value={pnr} />
      <label htmlFor="refund" className="label">
        Refund amount in ₹
      </label>
      <input
        id="refund"
        name="refund"
        type="number"
        inputMode="numeric"
        min="0"
        max={amount}
        step="1"
        required
        defaultValue={state?.refund ?? defaultRefund}
        className="field tabular-nums"
        aria-invalid={fieldError ? "true" : undefined}
        aria-describedby={fieldError ? "refund-hint refund-error" : "refund-hint"}
      />
      {fieldError ? (
        <p id="refund-error" className="field-error">
          {fieldError}
        </p>
      ) : null}
      <p id="refund-hint" className="meta mt-2">
        {hint}
      </p>

      {state?.error ? (
        <p className="mt-4 rounded-sm bg-danger-soft px-4 py-3 text-danger" role="alert">
          {state.error}
        </p>
      ) : null}

      {confirming ? (
        <div className="mt-5 rounded-md border border-line-strong p-4">
          <p>Cancel {pnr} and free its berths? This cannot be undone.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" className="btn btn-danger" disabled={pending}>
              {pending ? "Cancelling" : "Confirm cancellation"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={pending}>
              Keep booking
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-danger mt-5" onClick={() => setConfirming(true)}>
          Cancel booking
        </button>
      )}
    </form>
  );
}
