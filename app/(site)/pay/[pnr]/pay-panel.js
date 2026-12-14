"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MultiStepLoader } from "@/components/ui/multi-step-loader";
import { confirmPaymentAction } from "../actions";
import { expiredText } from "@/components/ticket/booking-utils";

const STEPS = [
  { text: "Opening UPI" },
  { text: "Waiting for payment" },
  { text: "Payment received" },
  { text: "Confirming your berths" },
  { text: "Ticket ready" },
];
const WAIT_STEP = 1; // the loader waits on "Waiting for payment" until the server confirms

// A clock that ticks once a second, read through useSyncExternalStore (no setState in effects).
function subscribeSeconds(onChange) {
  const id = setInterval(onChange, 1000);
  return () => clearInterval(id);
}
const getNowSeconds = () => Math.floor(Date.now() / 1000);
const getServerNow = () => null;

function formatLeft(total) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function PayPanel({ pnr, amountLabel, holdUntil, initialSecondsLeft, holdMinutes, phone }) {
  const router = useRouter();
  // idle | paying | paid | expired | cancelled | error
  const [phase, setPhase] = useState("idle");
  const messageRef = useRef(null);

  const nowSec = useSyncExternalStore(subscribeSeconds, getNowSeconds, getServerNow);
  const holdUntilSec = Math.floor(Date.parse(holdUntil) / 1000);
  const secondsLeft =
    nowSec === null || Number.isNaN(holdUntilSec) ? initialSecondsLeft : Math.max(0, holdUntilSec - nowSec);

  const paying = phase === "paying" || phase === "paid";
  const expired = phase === "expired" || (!paying && secondsLeft <= 0);
  const ended = expired || phase === "cancelled";

  // When the loader closes with a problem, move focus to the message so it is read out.
  useEffect(() => {
    if (phase === "expired" || phase === "cancelled" || phase === "error") messageRef.current?.focus();
  }, [phase]);

  async function pay() {
    if (paying) return;
    setPhase("paying");
    let result = "error";
    try {
      result = await confirmPaymentAction(pnr);
    } catch {
      result = "error";
    }
    if (result === "confirmed") setPhase("paid");
    else if (result === "expired") setPhase("expired");
    else if (result === "cancelled") setPhase("cancelled");
    else setPhase("error");
  }

  return (
    <section aria-labelledby="upi-heading" className="card p-5 sm:p-7">
      <MultiStepLoader
        loading={paying}
        loadingStates={STEPS}
        duration={700}
        loop={false}
        holdAt={phase === "paid" ? undefined : WAIT_STEP}
        onComplete={() => router.push(`/ticket/${pnr}`)}
        label={`Paying ${amountLabel} by UPI`}
      />

      <div className="flex items-center justify-between gap-4">
        <h2 id="upi-heading" className="h3">
          UPI
        </h2>
        {!ended ? (
          <p className={secondsLeft < 120 ? "text-[14px] font-medium text-warn" : "text-[14px] font-medium text-muted"}>
            <span className="inline-flex items-center gap-1.5">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="8" cy="8" r="6.25" />
                <path d="M8 4.5V8l2.25 1.5" />
              </svg>
              Berths held for <span className="tabular-nums">{formatLeft(secondsLeft)}</span>
            </span>
          </p>
        ) : null}
      </div>

      {ended ? (
        <div ref={messageRef} tabIndex={-1} role="status" className="mt-5 outline-none">
          <p className="text-[17px]">
            {phase === "cancelled" ? "This booking was cancelled, so it cannot be paid." : expiredText(holdMinutes)}
          </p>
          <Link href="/#book" className="btn btn-primary btn-lg mt-6 w-full sm:w-auto">
            Book a berth
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-3 text-muted">Pay from any UPI app: Google Pay, PhonePe, Paytm or BHIM.</p>
          <button type="button" className="btn btn-primary btn-lg mt-6 w-full" onClick={pay} disabled={paying}>
            Pay {amountLabel} by UPI
          </button>
          <p className="meta mt-3">Test mode: no money is charged.</p>
          <div ref={messageRef} tabIndex={-1} role="status" className="outline-none">
            {phase === "error" ? (
              <p className="mt-4 rounded-sm bg-danger-soft px-4 py-3 text-[15px] text-danger">
                The payment did not go through and no money was charged. Press the button to try again, or call{" "}
                {phone}.
              </p>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
