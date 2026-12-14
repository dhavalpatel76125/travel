// Presentational summary of a booking. Takes the plain object from bookingSummary(); no hooks,
// so it works in server and client components.
export function RouteLine({ fromName, toName, className = "" }) {
  return (
    <p className={`text-[22px] font-medium leading-tight tracking-[-0.02em] ${className}`}>
      {fromName}
      <span aria-hidden="true" className="px-2 text-muted">
        →
      </span>
      <span className="sr-only"> to </span>
      {toName}
    </p>
  );
}

export function JourneySummary({ summary, showTotal = true }) {
  const s = summary;
  return (
    <div>
      <RouteLine fromName={s.fromName} toName={s.toName} />
      <p className="meta mt-1">
        {s.serviceCode}
        {s.coach ? ` · ${s.coach}` : ""}
      </p>

      {s.timed ? (
        <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-3">
          <div>
            <dt className="meta">Boarding at {s.fromName}</dt>
            <dd className="mt-1 font-medium">{s.boardLabel}</dd>
          </div>
          <div>
            <dt className="meta">Arrival at {s.toName}</dt>
            <dd className="mt-1 font-medium">{s.arriveLabel}</dd>
          </div>
          <div>
            <dt className="meta">Journey time</dt>
            <dd className="mt-1 font-medium">{s.durationLabel}</dd>
          </div>
        </dl>
      ) : (
        <div className="mt-6">
          <dl>
            <dt className="meta">Service date</dt>
            <dd className="mt-1 font-medium">{s.dateLabel}</dd>
          </dl>
          <p className="meta mt-2">
            The timetable of this service has changed since you booked, so the boarding time is not shown.
          </p>
        </div>
      )}

      <div className="mt-6 border-t border-line pt-5">
        <p className="meta">{s.passengers.length === 1 ? "Berth" : `${s.passengers.length} berths`}</p>
        <ul className="mt-2 divide-y divide-line">
          {s.passengers.map((p) => (
            <li key={p.seat || p.name} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
              <span className="font-medium">{p.name}</span>
              <span className="text-[15px] text-muted">
                {p.berth}
                {p.age !== "" ? ` · ${p.age} · ${p.gender}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {showTotal ? (
        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-line pt-4">
          <span className="font-medium">Total</span>
          <span className="text-[22px] font-medium tabular-nums">{s.amountLabel}</span>
        </div>
      ) : null}
    </div>
  );
}
