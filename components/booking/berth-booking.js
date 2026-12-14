"use client";

import { startTransition, useActionState, useEffect, useReducer, useRef, useState } from "react";
import { berthFare, formatINR, isBlocked, isLowerBerth, isSeat, layoutOf } from "@/lib/trips";
import { cn } from "@/lib/utils";
import { bookBerths } from "@/app/(site)/book/actions";
import { BerthLegend, BerthMap } from "./berth-map";
import { GENDERS, checkPassengers, fieldId, isLadiesOnly } from "./rules";
import { takenMap } from "./trip-params";

const POLL_MS = 5000;

function listSeats(seats) {
  if (seats.length === 1) return seats[0];
  return `${seats.slice(0, -1).join(", ")} and ${seats[seats.length - 1]}`;
}

function sameMap(a, b) {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
}

function init(initialTaken) {
  return { taken: takenMap(initialTaken), selected: [], passengers: {}, notice: "" };
}

/** Actions carry the trip's `bus` and the booking limit `max`, so the reducer stays pure. */
function reducer(state, action) {
  const { bus } = action;
  switch (action.type) {
    case "toggle": {
      const seat = action.seat;
      if (!isSeat(bus, seat) || isBlocked(bus, seat)) {
        return { ...state, notice: `Berth ${seat} is not for sale. Choose another berth.` };
      }
      if (seat in state.taken) return { ...state, notice: `Berth ${seat} is already booked. Choose another berth.` };
      if (state.selected.includes(seat)) {
        const passengers = { ...state.passengers };
        delete passengers[seat];
        return { ...state, selected: state.selected.filter((s) => s !== seat), passengers, notice: "" };
      }
      if (state.selected.length >= action.max) {
        return { ...state, notice: `You can book up to ${action.max} berths in one booking.` };
      }
      const gender = isLadiesOnly(bus, seat, state.taken) ? "F" : "";
      return {
        ...state,
        selected: [...state.selected, seat],
        passengers: { ...state.passengers, [seat]: { name: "", age: "", gender } },
        notice: "",
      };
    }
    case "edit": {
      const p = state.passengers[action.seat];
      if (!p) return state;
      return { ...state, passengers: { ...state.passengers, [action.seat]: { ...p, [action.field]: action.value } } };
    }
    case "taken": {
      const taken = takenMap(action.taken);
      const lost = state.selected.filter((s) => s in taken);
      const selected = state.selected.filter((s) => !(s in taken));
      const passengers = { ...state.passengers };
      for (const s of lost) delete passengers[s];
      // A berth whose partner was just taken by a woman is now for a female passenger only.
      const nowLadies = selected.filter(
        (s) => isLadiesOnly(bus, s, taken) && passengers[s].gender && passengers[s].gender !== "F",
      );
      for (const s of nowLadies) passengers[s] = { ...passengers[s], gender: "" };

      if (!lost.length && !nowLadies.length && sameMap(taken, state.taken)) return state;

      const parts = [];
      if (lost.length && !(action.quiet && selected.length)) {
        parts.push(
          lost.length === 1
            ? `Berth ${lost[0]} was just booked by someone else. Choose another berth.`
            : `Berths ${listSeats(lost)} were just booked by someone else. Choose other berths.`,
        );
      }
      if (nowLadies.length) {
        parts.push(
          `${nowLadies.length === 1 ? "Berth" : "Berths"} ${listSeats(nowLadies)} can now be booked only for a female passenger, because ${nowLadies.length === 1 ? "the berth next to it was" : "the berths next to them were"} booked by a woman.`,
        );
      }
      const notice = parts.length ? parts.join(" ") : action.quiet ? "" : state.notice;
      return { taken, selected, passengers, notice };
    }
    default:
      return state;
  }
}

/** Selected berths grouped by price: [{ label, price, seats }]; one group when every berth costs the same. */
function priceGroups(bus, fare, selected) {
  const lower = selected.filter((s) => isLowerBerth(s));
  const upper = selected.filter((s) => !isLowerBerth(s));
  const groups = [
    { label: "Lower deck", seats: lower, price: berthFare(bus, fare, "L1") },
    { label: "Upper deck", seats: upper, price: berthFare(bus, fare, "U1") },
  ].filter((g) => g.seats.length);
  if (groups.length === 2 && groups[0].price === groups[1].price) {
    return [{ label: "Fare", seats: selected, price: groups[0].price }];
  }
  if (groups.length === 1) return [{ ...groups[0], label: "Fare" }];
  return groups;
}

/**
 * Berth map + passenger form for one journey.
 * tripDate is the service's departure date from its first stop (used for live availability);
 * travelDate is the date the passenger boards (sent to the server, which recomputes everything).
 * `bus` is the trip's berth plan, `fare` the base fare per berth (berthFare adds the lower-deck extra),
 * `maxSeats` and `holdMinutes` come from the settings.
 */
export function BerthBooking({
  serviceCode,
  from,
  to,
  travelDate,
  tripDate,
  bus,
  fare,
  maxSeats,
  holdMinutes,
  initialTaken,
  live = true,
}) {
  const [booking, dispatch] = useReducer(reducer, initialTaken, init);
  const { taken, selected, passengers, notice } = booking;
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [formStatus, setFormStatus] = useState("");
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef(null);
  const pendingRef = useRef(false);

  const [state, formAction, pending] = useActionState(bookBerths, null);

  // A new answer from the server: show its errors and message, refresh the map if it sent the taken list.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    setErrors(state?.errors ?? {});
    setFormStatus(state?.message ?? "");
    if (state?.errors) setFocusTick((t) => t + 1);
    if (state?.taken) dispatch({ type: "taken", taken: state.taken, quiet: true, bus });
  }

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  useEffect(() => {
    if (focusTick) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [focusTick]);

  // Live availability: every 5 s while the tab is visible, and right away when the window gets focus.
  useEffect(() => {
    if (!live) return;
    const url = `/api/seats?${new URLSearchParams({ service: serviceCode, date: tripDate, from, to })}`;
    let timer = null;
    let busy = false;
    let stopped = false;

    async function load() {
      if (busy || stopped || document.hidden || pendingRef.current) return;
      busy = true;
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (!stopped && !pendingRef.current && Array.isArray(data.taken)) dispatch({ type: "taken", taken: data.taken, bus });
        }
      } catch {
        // offline or server busy: try again on the next tick
      } finally {
        busy = false;
      }
    }
    function start() {
      if (timer === null) timer = setInterval(load, POLL_MS);
    }
    function stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    }
    function onVisibility() {
      if (document.hidden) stop();
      else {
        load();
        start();
      }
    }

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", load);
    return () => {
      stopped = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", load);
    };
  }, [live, serviceCode, tripDate, from, to, bus]);

  function clearError(id) {
    setErrors((e) => {
      if (!e[id]) return e;
      const next = { ...e };
      delete next[id];
      return next;
    });
  }

  function edit(seat, field, value) {
    dispatch({ type: "edit", seat, field, value });
    clearError(fieldId(seat, field));
  }

  function onSubmit(e) {
    e.preventDefault();
    if (pending) return;
    const list = selected.map((seat) => ({ seat, ...passengers[seat] }));
    const found = checkPassengers({ passengers: list, phone, email }, taken, bus);
    setErrors(found);
    if (Object.keys(found).length) {
      setFormStatus("Some details need fixing. See the messages under the fields.");
      setFocusTick((t) => t + 1);
      return;
    }
    setFormStatus("");
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  const total = selected.reduce((sum, seat) => sum + berthFare(bus, fare, seat), 0);
  const groups = priceGroups(bus, fare, selected);
  const berthWord = selected.length === 1 ? "berth" : "berths";
  const countWord = (n) => `${n} ${n === 1 ? "berth" : "berths"}`;
  const hasDoubles = layoutOf(bus).left === 2 || layoutOf(bus).right === 2;
  const toggle = (seat) => dispatch({ type: "toggle", seat, bus, max: maxSeats });

  const describe = (id, hintId) => {
    const ids = [hintId, errors[id] ? `${id}-error` : null].filter(Boolean).join(" ");
    return ids || undefined;
  };
  const fieldError = (id) =>
    errors[id] ? (
      <p id={`${id}-error`} className="field-error">
        {errors[id]}
      </p>
    ) : null;

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] lg:items-start xl:gap-14">
      <section aria-labelledby="berths-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="berths-heading" className="h3">
            Choose berths
          </h2>
          <p className="meta">Up to {maxSeats} berths in one booking</p>
        </div>

        <div className="mt-4">
          <BerthMap
            bus={bus}
            taken={taken}
            selected={selected}
            fare={fare}
            disabled={pending}
            onToggle={toggle}
          />
        </div>

        <div className="mt-4">
          <BerthLegend bus={bus} fare={fare} />
        </div>

        {/* Phones and tablets: a bar that stays at the bottom of the screen while the map is in view. */}
        <div
          className={cn(
            "sticky bottom-0 z-10 -mx-5 bg-bg px-5 sm:-mx-8 sm:px-8 lg:hidden",
            (notice || selected.length > 0) && "mt-4 border-t border-line py-3",
          )}
        >
          <p role="status" className={cn("text-[15px] font-medium text-warn", notice && "mb-2")}>
            {notice}
          </p>
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px]">
                <span className="font-medium">{listSeats(selected)}</span>
                <span className="text-muted"> · </span>
                <span className="font-medium">{formatINR(total)}</span>
              </p>
              <a href="#passengers" className="btn btn-primary">
                Add passenger details
              </a>
            </div>
          )}
        </div>
      </section>

      <section id="passengers" aria-labelledby="passengers-heading" className="scroll-mt-24">
        <h2 id="passengers-heading" className="h3">
          Passenger details
        </h2>
        <p role="status" className={cn("hidden text-[15px] font-medium text-warn lg:block", notice && "mt-3")}>
          {notice}
        </p>

        {selected.length === 0 ? (
          <div className="card mt-4 p-5 sm:p-6">
            <p>Choose one or more berths on the map. A form for each passenger opens here.</p>
            {hasDoubles && (
              <p className="meta mt-2">
                Pair berths are doubles: two berths side by side. A berth next to one booked by a woman is for a female
                passenger only.
              </p>
            )}
          </div>
        ) : (
          <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-4 grid gap-4">
            <input type="hidden" name="service" value={serviceCode} />
            <input type="hidden" name="from" value={from} />
            <input type="hidden" name="to" value={to} />
            <input type="hidden" name="date" value={travelDate} />

            {selected.map((seat, i) => {
              const p = passengers[seat];
              const ladies = isLadiesOnly(bus, seat, taken);
              const deck = seat.startsWith("L") ? "lower deck" : "upper deck";
              const nameId = fieldId(seat, "name");
              const ageId = fieldId(seat, "age");
              const genderId = fieldId(seat, "gender");
              const ladiesHint = `${genderId}-hint`;
              return (
                <div key={seat} className="card relative p-4 sm:p-5">
                  <fieldset className="m-0 min-w-0 border-0 p-0">
                    <legend className="pr-24 text-[16px] font-medium">
                      Berth {seat}, {deck}
                    </legend>
                    <input type="hidden" name={`passenger[${i}][seat]`} value={seat} />
                    {ladies && (
                      <p id={ladiesHint} className="mt-1 text-[14px] text-female">
                        For a female passenger only: the berth next to it is booked by a woman.
                      </p>
                    )}

                    <div className="mt-4">
                      <label htmlFor={nameId} className="label">
                        Name
                      </label>
                      <input
                        id={nameId}
                        name={`passenger[${i}][name]`}
                        className="field"
                        autoComplete={i === 0 ? "name" : "off"}
                        maxLength={60}
                        value={p.name}
                        onChange={(e) => edit(seat, "name", e.target.value)}
                        aria-invalid={errors[nameId] ? true : undefined}
                        aria-describedby={describe(nameId)}
                      />
                      {fieldError(nameId)}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor={ageId} className="label">
                          Age
                        </label>
                        <input
                          id={ageId}
                          name={`passenger[${i}][age]`}
                          className="field"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete="off"
                          maxLength={3}
                          value={p.age}
                          onChange={(e) => edit(seat, "age", e.target.value.replace(/\D/g, ""))}
                          aria-invalid={errors[ageId] ? true : undefined}
                          aria-describedby={describe(ageId)}
                        />
                        {fieldError(ageId)}
                      </div>
                      <div>
                        <label htmlFor={genderId} className="label">
                          Gender
                        </label>
                        <select
                          id={genderId}
                          name={`passenger[${i}][gender]`}
                          className="field"
                          value={p.gender}
                          onChange={(e) => edit(seat, "gender", e.target.value)}
                          aria-invalid={errors[genderId] ? true : undefined}
                          aria-describedby={describe(genderId, ladies ? ladiesHint : null)}
                        >
                          <option value="">Choose</option>
                          {GENDERS.filter((g) => !ladies || g.value === "F").map((g) => (
                            <option key={g.value} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                        {fieldError(genderId)}
                      </div>
                    </div>
                  </fieldset>
                  <button
                    type="button"
                    className="absolute right-2 top-2 inline-flex min-h-11 items-center rounded-sm px-3 text-[14px] font-medium text-muted transition-colors hover:text-danger"
                    onClick={() => toggle(seat)}
                    disabled={pending}
                    aria-label={`Remove berth ${seat}`}
                  >
                    Remove
                  </button>
                </div>
              );
            })}

            <div className="card p-4 sm:p-5">
              <fieldset className="m-0 min-w-0 border-0 p-0">
                <legend className="text-[16px] font-medium">Contact details</legend>
                <div className="mt-4">
                  <label htmlFor="phone" className="label">
                    Mobile number
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="field"
                    maxLength={16}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      clearError("phone");
                    }}
                    aria-invalid={errors.phone ? true : undefined}
                    aria-describedby={describe("phone", "phone-hint")}
                  />
                  <p id="phone-hint" className="meta mt-1.5">
                    We send the ticket to this number on WhatsApp.
                  </p>
                  {fieldError("phone")}
                </div>
                <div className="mt-4">
                  <label htmlFor="email" className="label">
                    Email (optional)
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    className="field"
                    maxLength={254}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError("email");
                    }}
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={describe("email")}
                  />
                  {fieldError("email")}
                </div>
              </fieldset>
            </div>

            <div className="card p-4 sm:p-5">
              <h3 className="text-[16px] font-medium">Fare</h3>
              <dl className="mt-3 grid gap-2 text-[15px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Berths</dt>
                  <dd className="text-right font-medium">{listSeats(selected)}</dd>
                </div>
                {groups.map((g) => (
                  <div key={g.label} className="flex justify-between gap-4">
                    <dt className="text-muted">{g.label}</dt>
                    <dd className="text-right">
                      {formatINR(g.price)} × {countWord(g.seats.length)}
                    </dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 border-t border-line pt-3 text-[18px]">
                  <dt className="font-medium">Total</dt>
                  <dd className="font-medium">{formatINR(total)}</dd>
                </div>
              </dl>
              <p className="meta mt-3">
                We hold your {berthWord} for {holdMinutes} minutes while you pay.
              </p>

              <p
                role="status"
                className={cn(
                  "text-[15px] font-medium",
                  formStatus && !pending && "mt-4 rounded-sm bg-danger-soft px-3 py-2 text-danger",
                )}
              >
                {pending ? <span className="sr-only">Holding your berths</span> : formStatus}
              </p>

              <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={pending}>
                {pending ? "Holding your berths…" : "Continue to payment"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
