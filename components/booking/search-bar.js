"use client";

import Form from "next/form";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Compact search form (GET /search). `min` / `max` come from the server so the date limits match its check.
 * `stops` = the active stops in order ([{ code, name }]).
 * `errors` = { from?, to?, date? } from the server's check of the current URL.
 */
export function SearchBar({ stops = [], from = "", to = "", date = "", min, max, errors = {}, className }) {
  const nameOf = (code) => stops.find((s) => s.code === code)?.name ?? code;
  const [values, setValues] = useState({ from, to, date });
  const [localErrors, setLocalErrors] = useState({});
  const shown = { ...errors, ...localErrors };

  function set(name, value) {
    setValues((v) => ({ ...v, [name]: value }));
    setLocalErrors((e) => ({ ...e, [name]: undefined }));
  }

  function onSubmit(e) {
    const next = {};
    if (!values.from) next.from = "Choose the stop where you board";
    if (!values.to) next.to = "Choose the stop where you get off";
    else if (values.from && values.from === values.to) next.to = `Choose a stop other than ${nameOf(values.from)}`;
    if (!values.date) next.date = "Choose a travel date";
    if (Object.keys(next).length) {
      e.preventDefault();
      setLocalErrors(next);
      document.getElementById(`search-${Object.keys(next)[0]}`)?.focus();
    }
  }

  function swap() {
    setValues((v) => ({ ...v, from: v.to, to: v.from }));
    setLocalErrors({});
  }

  const fieldProps = (name) => ({
    id: `search-${name}`,
    name,
    "aria-invalid": shown[name] ? true : undefined,
    "aria-describedby": shown[name] ? `search-${name}-error` : undefined,
  });

  const error = (name) =>
    shown[name] ? (
      <p id={`search-${name}-error`} className="field-error">
        {shown[name]}
      </p>
    ) : null;

  return (
    <Form action="/search" onSubmit={onSubmit} noValidate className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_1fr_auto] lg:items-start", className)}>
      <div>
        <label htmlFor="search-from" className="label">
          From
        </label>
        <select {...fieldProps("from")} className="field" value={values.from} onChange={(e) => set("from", e.target.value)}>
          <option value="">Choose a stop</option>
          {stops.map((stop) => (
            <option key={stop.code} value={stop.code}>
              {stop.name}
            </option>
          ))}
        </select>
        {error("from")}
      </div>

      <div className="hidden lg:block">
        <span className="label" aria-hidden="true">&nbsp;</span>
        <button
          type="button"
          onClick={swap}
          className="btn btn-secondary h-12 w-12 px-0"
          aria-label="Swap From and To"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M4 7h12m0 0-3-3m3 3-3 3M16 13H4m0 0 3-3m-3 3 3 3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div>
        <label htmlFor="search-to" className="label">
          To
        </label>
        <select {...fieldProps("to")} className="field" value={values.to} onChange={(e) => set("to", e.target.value)}>
          <option value="">Choose a stop</option>
          {stops.map((stop) => (
            <option key={stop.code} value={stop.code}>
              {stop.name}
            </option>
          ))}
        </select>
        {error("to")}
      </div>

      <div>
        <label htmlFor="search-date" className="label">
          Date
        </label>
        <input
          {...fieldProps("date")}
          type="date"
          className="field"
          min={min}
          max={max}
          value={values.date}
          onChange={(e) => set("date", e.target.value)}
        />
        {error("date")}
      </div>

      <div className="sm:col-span-2 lg:col-span-1">
        <span className="label hidden lg:block" aria-hidden="true">&nbsp;</span>
        <button type="submit" className="btn btn-primary btn-lg w-full">
          Find buses
        </button>
      </div>
    </Form>
  );
}
