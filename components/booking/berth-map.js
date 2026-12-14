// Berth map: the decks of the trip's bus; each row = left group (1 or 2 berths), aisle, right group (1 or 2 berths).
// Presentational only; state lives in berth-booking.js.
import { berthFare, busDecks, deckRows, formatINR, isBlocked, layoutOf } from "@/lib/trips";
import { cn } from "@/lib/utils";
import { isLadiesOnly } from "./rules";

/** "blocked" | "available" | "ladies" | "selected" | "taken" | "taken-f" */
export function berthState(code, { bus, taken, selected }) {
  if (isBlocked(bus, code)) return "blocked";
  if (code in taken) return taken[code] === "F" ? "taken-f" : "taken";
  if (selected.includes(code)) return "selected";
  return isLadiesOnly(bus, code, taken) ? "ladies" : "available";
}

const HATCH = "bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_4px,transparent_4px_8px)]";

const STYLES = {
  available: "border-line-strong bg-paper text-ink hover:border-action",
  ladies: "border-female bg-paper text-ink hover:border-action",
  selected: "border-action bg-action text-action-ink",
  taken: "cursor-not-allowed border-transparent bg-surface text-muted",
  "taken-f": "cursor-not-allowed border-transparent bg-female-soft text-female",
  blocked: cn("cursor-not-allowed border-dashed border-line-strong bg-bg text-muted", HATCH),
};

function Berth({ code, deckName, bus, taken, selected, fare, onToggle, disabled }) {
  const state = berthState(code, { bus, taken, selected });
  const isSelected = state === "selected";
  const isBlockedBerth = state === "blocked";
  const isTaken = state === "taken" || state === "taken-f";
  const unavailable = isTaken || isBlockedBerth;
  const ladies = !unavailable && isLadiesOnly(bus, code, taken);

  let status;
  if (isBlockedBerth) status = "not for sale";
  else if (state === "taken") status = "booked";
  else if (state === "taken-f") status = "booked by a female passenger";
  else if (ladies) status = "available for a female passenger only";
  else status = "available";
  const price = unavailable ? "" : `, ${formatINR(berthFare(bus, fare, code))}`;
  const label = `Berth ${code}, ${deckName.toLowerCase()}, ${status}${price}`;

  let sub = null;
  if (isTaken) sub = "Sold";
  else if (ladies) sub = "Ladies";

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-disabled={unavailable || disabled ? true : undefined}
      aria-label={label}
      onClick={() => {
        if (!disabled) onToggle(code);
      }}
      className={cn(
        "relative flex min-h-[84px] w-full flex-col items-center justify-between rounded-sm border px-0.5 pb-2 pt-2.5 transition-colors",
        STYLES[state],
        ladies && state === "selected" && "border-female",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-6 rounded-sm border border-current opacity-40", isBlockedBerth && "invisible")}
      />
      <span aria-hidden="true" className="text-[14px] font-medium leading-none">
        {code}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex h-4 items-center whitespace-nowrap text-[13px] font-medium leading-none tracking-[-0.01em]",
          ladies && !isSelected && "text-female",
        )}
      >
        {isSelected ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="m3 7.5 2.5 2.5L11 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          sub
        )}
      </span>
    </button>
  );
}

function SteeringWheel() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="9" cy="9" r="7" />
      <circle cx="9" cy="9" r="1.8" />
      <path d="M2 9h5.2M10.8 9H16M9 10.8V16" strokeLinecap="round" />
    </svg>
  );
}

const BERTH_COL = "minmax(44px,60px)";

export function Deck({ deck, bus, taken, selected, fare, onToggle, disabled }) {
  const headingId = `deck-${deck.id}`;
  const { left, right } = layoutOf(bus);
  // Berths of a group sit side by side; the aisle takes the space in between.
  const columns = [...Array(left).fill(BERTH_COL), "minmax(12px,1fr)", ...Array(right).fill(BERTH_COL)].join(" ");
  const props = { deckName: deck.name, bus, taken, selected, fare, onToggle, disabled };
  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-line bg-paper p-4">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
        <h3 id={headingId} className="text-[15px] font-medium">
          {deck.name}
        </h3>
        <span className="meta inline-flex items-center gap-1.5">
          <SteeringWheel />
          Front
        </span>
      </div>
      <ul className="mt-4 grid gap-2.5">
        {deckRows(bus, deck.id).map((row) => (
          <li key={row.left[0] ?? row.right[0]} className="grid gap-x-1.5" style={{ gridTemplateColumns: columns }}>
            {row.left.map((code) => (
              <Berth key={code} code={code} {...props} />
            ))}
            <span aria-hidden="true" />
            {row.right.map((code) => (
              <Berth key={code} code={code} {...props} />
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BerthMap({ bus, ...props }) {
  const decks = busDecks(bus);
  const { left, right } = layoutOf(bus);
  // Two decks side by side when they fit: a 4-berth row is too wide for that beside the passenger form at lg.
  const sideBySide = left + right >= 4 ? "md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" : "md:grid-cols-2";
  return (
    <div className={cn("grid gap-4", decks.length > 1 ? sideBySide : "max-w-[420px]")}>
      {decks.map((deck) => (
        <Deck key={deck.id} deck={deck} bus={bus} {...props} />
      ))}
    </div>
  );
}

const LEGEND = [
  { key: "available", label: "Available" },
  { key: "selected", label: "Selected" },
  { key: "taken", label: "Booked" },
  { key: "taken-f", label: "Booked by a woman" },
  { key: "ladies", label: "Ladies only" },
  { key: "blocked", label: "Not for sale" },
];

/** Colour key; "Not for sale" only when the bus has such berths, and the deck prices when they differ. */
export function BerthLegend({ bus, fare }) {
  const decks = busDecks(bus);
  const hasBlocked = (bus.blocked ?? []).length > 0;
  const lower = berthFare(bus, fare, "L1");
  const upper = berthFare(bus, fare, "U1");
  const pricesDiffer = decks.length === 2 && lower !== upper;
  return (
    <div className="grid gap-2">
      <ul aria-label="Berth colours" className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
        {LEGEND.filter((item) => item.key !== "blocked" || hasBlocked).map((item) => (
          <li key={item.key} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={cn("inline-block h-[26px] w-[18px] rounded-sm border", STYLES[item.key])} />
            {item.label}
          </li>
        ))}
      </ul>
      {pricesDiffer && (
        <p className="text-[14px]">
          Lower berth {formatINR(lower)}, upper berth {formatINR(upper)}
        </p>
      )}
    </div>
  );
}
