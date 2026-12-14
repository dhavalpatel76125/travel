// Berth chart of one trip for the operator: every deck of the coach in its own layout (2+1, 1+1, 2+2 ...),
// each berth with the passenger(s) on it and the part of the route they travel. Blocked berths show as "Not for sale".
// Server-safe (no hooks).
import { busDecks, busSeats, deckRows, isBlocked, layoutOf } from "@/lib/trips";
import { cn } from "@/lib/utils";

/** Sorts berth codes like the coach: lower deck first, then by number. */
export function compareSeats(a, b) {
  const deck = (s) => (String(s).startsWith("L") ? 0 : String(s).startsWith("U") ? 1 : 2);
  const num = (s) => parseInt(String(s).slice(1), 10) || 0;
  return deck(a) - deck(b) || num(a) - num(b) || String(a).localeCompare(String(b));
}

/** occupants: [{ name, gender, age, from, to, pending }] sorted along the route. */
function Berth({ code, occupants = [], blocked }) {
  const taken = occupants.length > 0;
  const female = occupants.some((o) => o.gender === "F");
  return (
    <div
      className={cn(
        "min-h-[76px] min-w-0 rounded-sm border px-2 py-1.5 text-[13px] leading-snug",
        !taken && !blocked && "border-line bg-paper",
        !taken && blocked && "border-dashed border-line-strong bg-surface",
        taken && female && "border-line bg-female-soft",
        taken && !female && "border-line bg-action-soft",
      )}
    >
      <p className="font-medium">{code}</p>
      {taken ? (
        <ul>
          {occupants.map((o, i) => (
            <li key={i} className="mt-0.5 min-w-0">
              <span className="block break-words">{o.name}</span>
              <span className="block break-words text-muted">
                {o.gender || "?"}
                {o.age ? ` ${o.age}` : ""} · {o.from}–{o.to}
              </span>
              {o.pending ? <span className="block font-medium text-warn">On hold, unpaid</span> : null}
            </li>
          ))}
          {blocked ? <li className="mt-0.5 text-muted">Not for sale now</li> : null}
        </ul>
      ) : (
        <p className="mt-0.5 break-words text-muted">{blocked ? "Not for sale" : "Free"}</p>
      )}
    </div>
  );
}

/** bus: a row of net.buses. occupants: { [seat]: [...] }. */
export function BerthChart({ bus, occupants, label }) {
  const { left, right } = layoutOf(bus);
  const columns = `repeat(${left}, minmax(0, 1fr)) var(--aisle) repeat(${right}, minmax(0, 1fr))`;
  const onBus = new Set(busSeats(bus));
  // Berths booked before the coach's layout was changed: they are not in the chart, so list them.
  const stray = Object.keys(occupants)
    .filter((s) => !onBus.has(s))
    .sort(compareSeats);

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-2">
        {busDecks(bus).map((deck) => (
          <div
            key={deck.id}
            role="group"
            aria-label={`${label}, ${deck.name.toLowerCase()}`}
            className={cn("w-full", left + right > 3 ? "max-w-[760px]" : "max-w-[600px]")}
          >
            <p className="mb-2 text-[14px] font-medium">{deck.name}</p>
            <div className="grid gap-2">
              {deckRows(bus, deck.id).map((row) => (
                <div
                  key={row.left[0] ?? row.right[0]}
                  className="grid gap-1.5 [--aisle:10px] sm:gap-2 sm:[--aisle:20px]"
                  style={{ gridTemplateColumns: columns }}
                >
                  {row.left.map((code) => (
                    <Berth key={code} code={code} occupants={occupants[code]} blocked={isBlocked(bus, code)} />
                  ))}
                  <span aria-hidden="true" />
                  {row.right.map((code) => (
                    <Berth key={code} code={code} occupants={occupants[code]} blocked={isBlocked(bus, code)} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {stray.length ? (
        <p className="meta mt-4">
          Booked on berths that are no longer in this coach&apos;s layout:{" "}
          {stray.map((s) => `${s} (${occupants[s].map((o) => o.name).join(", ")})`).join("; ")}. See the manifest below.
        </p>
      ) : null}
    </>
  );
}

/** stops: [{ code, name }] of the timing. blocked: show the "Not for sale" key. */
export function BerthLegend({ stops, blocked = false }) {
  const swatch = "inline-block h-3.5 w-3.5 rounded-[4px] border border-line";
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className={cn(swatch, "bg-action-soft")} />
        Male or other passenger
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className={cn(swatch, "bg-female-soft")} />
        Female passenger
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className={cn(swatch, "bg-paper")} />
        Free
      </span>
      {blocked ? (
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn(swatch, "border-dashed border-line-strong bg-surface")} />
          Not for sale
        </span>
      ) : null}
      <span>{stops.map((s) => `${s.code} ${s.name}`).join(" · ")}</span>
    </div>
  );
}
