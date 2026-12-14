"use client";

// Adapted from Aceternity UI MultiStepLoader: brand tokens, an accessible dialog,
// reduced-motion support, and an optional `holdAt` step that waits until the caller is ready.
import { cn } from "@/lib/utils";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const ROW = 44; // px height of one step row

// true in the browser after hydration, false on the server: lets the overlay portal into <body>.
const noopSubscribe = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

function CheckIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.6}
      stroke="currentColor"
      aria-hidden="true"
      className={cn("size-6", className)}
    >
      <path d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
  );
}

function CheckFilled({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("size-6", className)}
    >
      <path
        fillRule="evenodd"
        d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function LoaderCore({ loadingStates, value, reduce }) {
  return (
    <ol aria-hidden="true" className="flex flex-col">
      {loadingStates.map((state, index) => {
        const distance = Math.abs(index - value);
        const opacity = reduce ? 1 : Math.max(1 - distance * 0.2, 0);
        const done = index < value;
        const current = index === value;
        const tone = current ? "text-action" : done ? "text-ink" : "text-muted";
        return (
          <motion.li
            key={index}
            className="flex items-center gap-3 text-left"
            style={{ height: ROW }}
            initial={reduce ? false : { opacity: 0, y: -(value * ROW) }}
            animate={reduce ? { opacity } : { opacity, y: -(value * ROW) }}
            transition={{ duration: reduce ? 0 : 0.5 }}
          >
            <span className={cn("shrink-0", tone)}>
              {index > value ? <CheckIcon /> : <CheckFilled />}
            </span>
            <span className={cn("text-[18px]", tone, current && "font-medium")}>{state.text}</span>
          </motion.li>
        );
      })}
    </ol>
  );
}

function LoaderDialog({ loadingStates, duration, loop, holdAt, onComplete, label }) {
  const [current, setCurrent] = useState(0);
  const reduce = useReducedMotion();
  const dialogRef = useRef(null);
  const completed = useRef(false);
  const last = loadingStates.length - 1;
  const complete = useEffectEvent(() => onComplete?.());

  // Move focus into the dialog while it is open.
  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  // One timer per step. State changes only inside the timeout callback.
  useEffect(() => {
    if (typeof holdAt === "number" && current >= holdAt) return undefined;
    const timer = setTimeout(() => {
      if (current < last) {
        setCurrent(current + 1);
      } else if (loop) {
        setCurrent(0);
      } else if (!completed.current) {
        completed.current = true;
        complete();
      }
    }, duration);
    return () => clearTimeout(timer);
  }, [current, last, loop, holdAt, duration]);

  const step = loadingStates[current];

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      aria-live="polite"
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.25 }}
      className="fixed inset-0 z-[100] flex h-full w-full items-center justify-center bg-bg/95 outline-none"
    >
      <div className="w-full max-w-md px-6">
        <p className="meta">{label}</p>
        <div
          className={cn("relative mt-4", !reduce && "overflow-hidden")}
          style={reduce ? undefined : { height: ROW * 5 }}
        >
          <div style={reduce ? undefined : { paddingTop: ROW * 2 }}>
            <LoaderCore loadingStates={loadingStates} value={current} reduce={reduce} />
          </div>
        </div>
        <p className="sr-only">
          Step {current + 1} of {loadingStates.length}: {step?.text}
        </p>
      </div>
    </motion.div>
  );
}

/**
 * Full-screen step loader.
 * - loadingStates: [{ text }]
 * - loading: show / hide (hiding resets it to the first step)
 * - duration: ms per step; loop: start again after the last step, or stop there (loop={false})
 * - holdAt: optional step index to wait at until the caller removes it
 * - onComplete: with loop={false}, called once after the last step has shown for `duration`
 */
export function MultiStepLoader({
  loadingStates,
  loading,
  duration = 2000,
  loop = true,
  holdAt,
  onComplete,
  label = "Loading",
}) {
  const isClient = useIsClient();
  if (!isClient) return null;

  // Portal into <body> so no sticky or transformed parent can trap the overlay under the site header.
  return createPortal(
    <AnimatePresence mode="wait">
      {loading ? (
        <LoaderDialog
          key="multi-step-loader"
          loadingStates={loadingStates}
          duration={duration}
          loop={loop}
          holdAt={holdAt}
          onComplete={onComplete}
          label={label}
        />
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
