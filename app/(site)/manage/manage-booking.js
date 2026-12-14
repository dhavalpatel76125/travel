"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { JourneySummary } from "@/components/ticket/journey-summary";
import { STATUS_PILL } from "@/components/ticket/booking-utils";
import { cancelBookingAction, findBookingAction } from "./actions";

const REFUND_TIME = "Refunds reach the UPI account in 5–7 working days.";

function Field({ id, name, label, hint, error, defaultValue, ...props }) {
  const describedBy = error ? `${id}-error` : `${id}-hint`;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        className="field"
        defaultValue={defaultValue}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="meta mt-1.5">
          {hint}
        </p>
      )}
    </div>
  );
}

export function ManageBooking({ initialPnr = "" }) {
  const [state, findAction, finding] = useActionState(findBookingAction, {
    status: "idle",
    values: { pnr: initialPnr, phone: "" },
  });
  const errors = state.errors ?? {};

  return (
    <>
      <form action={findAction} noValidate className="card p-5 sm:p-7">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="manage-pnr"
            name="pnr"
            label="PNR"
            hint="On your ticket, for example LD3F9A1C"
            error={errors.pnr}
            defaultValue={state.values?.pnr ?? ""}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={16}
            required
          />
          <Field
            id="manage-phone"
            name="phone"
            label="Mobile number"
            hint="The one you used when booking"
            error={errors.phone}
            defaultValue={state.values?.phone ?? ""}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={16}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary btn-lg mt-6 w-full sm:w-auto" disabled={finding}>
          {finding ? "Finding booking" : "Find booking"}
        </button>
        <div role="status">
          {state.status === "error" ? (
            <p className="mt-5 rounded-sm bg-danger-soft px-4 py-3 text-[15px] text-danger">{state.message}</p>
          ) : null}
          {state.status === "found" ? <p className="sr-only">Booking {state.pnr} found.</p> : null}
        </div>
      </form>

      {state.status === "found" ? (
        <FoundBooking key={state.key} pnr={state.pnr} phone={state.phone} view={state.view} />
      ) : null}
    </>
  );
}

function FoundBooking({ pnr, phone, view }) {
  const [cancelState, cancelAction, cancelling] = useActionState(cancelBookingAction, { status: "idle" });
  const [confirming, setConfirming] = useState(false);
  const warnRef = useRef(null);
  const startRef = useRef(null);
  const wasConfirming = useRef(false);
  const doneRef = useRef(null);

  // Two-step cancel: focus the warning when it appears (read out first), and go back to the start button on "Keep booking".
  useEffect(() => {
    if (confirming) warnRef.current?.focus();
    else if (wasConfirming.current) startRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  const justCancelled = cancelState.status === "cancelled";
  const status = justCancelled ? "cancelled" : view.status;

  // The confirm form disappears after a cancel: move focus to the result.
  useEffect(() => {
    if (justCancelled) doneRef.current?.focus();
  }, [justCancelled]);
  const pill = STATUS_PILL[status] ?? STATUS_PILL.confirmed;
  const refund = view.refund;

  return (
    <section aria-labelledby="found-heading" className="card mt-8 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="found-heading" className="h3">
          Booking {pnr}
        </h2>
        <span className={`pill ${pill.className}`}>{pill.label}</span>
      </div>

      <div className="mt-5">
        <JourneySummary summary={view.summary} />
      </div>

      {status === "confirmed" || status === "cancelled" ? (
        <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap">
          <Link href={`/ticket/${pnr}`} className="btn btn-secondary">
            View ticket
          </Link>
          {status === "confirmed" ? (
            <Link href={`/track/${pnr}`} className="btn btn-secondary">
              Track your bus
            </Link>
          ) : null}
        </div>
      ) : null}

      {status === "pending" ? (
        <div className="mt-6 border-t border-line pt-6">
          <p>This booking is not paid yet. Pay before the hold runs out to keep the berths.</p>
          <Link href={`/pay/${pnr}`} className="btn btn-primary mt-4">
            Pay for your booking
          </Link>
        </div>
      ) : null}

      {status === "expired" ? (
        <div className="mt-6 border-t border-line pt-6">
          <p>{view.expiredText}</p>
          <Link href="/#book" className="btn btn-primary mt-4">
            Book a berth
          </Link>
        </div>
      ) : null}

      {status === "cancelled" && !justCancelled ? (
        <p className="mt-6 border-t border-line pt-6">
          Cancelled{view.cancelledLabel ? ` on ${view.cancelledLabel}` : ""}.{" "}
          {view.refundAmount > 0 ? `Refund ${view.refundAmountLabel}. ${REFUND_TIME}` : "No refund was due."}
        </p>
      ) : null}

      {status === "confirmed" && !view.canCancel ? (
        <p className="mt-6 border-t border-line pt-6 text-muted">
          The bus has left your boarding point, so this booking can no longer be cancelled.
        </p>
      ) : null}

      {view.canCancel && refund && !justCancelled ? (
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="h3">Cancel this booking</h3>
          <p className="mt-2">
            {refund.percent > 0
              ? `Cancel now and get ${refund.amountLabel} back (${refund.percent}% of ${refund.paidLabel}). ${REFUND_TIME}`
              : refund.note}
          </p>

          {confirming ? (
            <form action={cancelAction} className="mt-5 rounded-md border border-line-strong p-4 sm:p-5">
              <input type="hidden" name="pnr" value={pnr} />
              <input type="hidden" name="phone" value={phone} />
              <p ref={warnRef} tabIndex={-1} className="font-medium outline-none">
                This cancels every berth on booking {pnr}. It cannot be undone.
              </p>
              <div className="mt-4 grid gap-3 sm:flex sm:flex-wrap">
                <button
                  type="submit"
                  className="btn btn-danger h-auto min-h-11 py-2.5 text-center whitespace-normal"
                  disabled={cancelling}
                >
                  {cancelling
                    ? "Cancelling booking"
                    : refund.percent > 0
                      ? `Yes, cancel and refund ${refund.amountLabel}`
                      : "Yes, cancel without refund"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setConfirming(false)}
                  disabled={cancelling}
                >
                  Keep booking
                </button>
              </div>
            </form>
          ) : (
            <button ref={startRef} type="button" className="btn btn-danger mt-5" onClick={() => setConfirming(true)}>
              Cancel booking
            </button>
          )}
        </div>
      ) : null}

      <div role="status">
        {cancelState.status === "error" ? (
          <p className="mt-5 rounded-sm bg-danger-soft px-4 py-3 text-[15px] text-danger">{cancelState.message}</p>
        ) : null}
        {justCancelled ? (
          <p ref={doneRef} tabIndex={-1} className="mt-6 rounded-sm bg-ok-soft px-4 py-3 text-ok outline-none">
            Booking {pnr} is cancelled.{" "}
            {cancelState.refundAmount > 0
              ? `${cancelState.refundLabel} will reach your UPI account in 5–7 working days.`
              : "No refund was due."}
          </p>
        ) : null}
      </div>
    </section>
  );
}
