import { busDecks, deckRows, isBlocked, layoutOf } from "@/lib/trips";
import { listNames } from "@/components/booking/trip-params";
import { cn } from "@/lib/utils";

const SIDE = { 1: "a single berth", 2: "a double berth" };

function Berth({ code, blocked, small, className }) {
  return (
    <div
      className={cn(
        "flex h-12 flex-col items-center justify-between px-0.5 pb-1.5 pt-2 sm:h-14",
        blocked && "bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_4px,transparent_4px_8px)]",
        className,
      )}
    >
      <span className={cn("h-1.5 w-3/5 rounded-full bg-surface", blocked && "invisible")} />
      <span className={cn("leading-none tabular-nums text-muted", small ? "text-[12px]" : "text-[13px]")}>{code}</span>
    </div>
  );
}

/** One group of berths beside the aisle: a single berth on its own, or a double in one frame. */
function Group({ bus, codes, small }) {
  if (codes.length === 0) return <span />;
  if (codes.length === 1) {
    return (
      <Berth
        code={codes[0]}
        blocked={isBlocked(bus, codes[0])}
        small={small}
        className="rounded-sm border border-line-strong bg-paper"
      />
    );
  }
  return (
    <div
      className="grid divide-x divide-line-strong overflow-hidden rounded-sm border border-line-strong bg-paper"
      style={{ gridTemplateColumns: `repeat(${codes.length}, minmax(0, 1fr))` }}
    >
      {codes.map((code) => (
        <Berth key={code} code={code} blocked={isBlocked(bus, code)} small={small} />
      ))}
    </div>
  );
}

function SteeringWheel() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" />
      <circle cx="10" cy="10" r="2" />
      <path d="M2.5 10H8M12 10h5.5M10 12v5.5" />
    </svg>
  );
}

function describe(bus, decks) {
  const { left, right } = layoutOf(bus);
  const parts = decks.map((d) => {
    const rows = deckRows(bus, d.id);
    const berths = rows.reduce((n, r) => n + r.left.length + r.right.length, 0);
    return `${d.name}: ${berths} berths in ${rows.length} rows`;
  });
  const where = decks.length === 2 ? "Two decks side by side, lower and upper." : `One deck, the ${decks[0].name.toLowerCase()}.`;
  const row =
    left === right
      ? `Each row has ${SIDE[left]} on each side of the aisle.`
      : `Each row has ${SIDE[left]} on the left, the aisle, and ${SIDE[right]} on the right.`;
  const blocked = (bus.blocked ?? []).filter((c) => decks.some((d) => c.startsWith(d.id)));
  const notForSale = blocked.length
    ? ` ${blocked.length === 1 ? "Berth" : "Berths"} ${listNames(blocked)} ${blocked.length === 1 ? "is" : "are"} not for sale.`
    : "";
  return `Berth plan of the coach, front at the top. ${where} ${parts.join(". ")}. ${row}${notForSale}`;
}

/** Static plan of one coach, front at the top. Drawn from deckRows(), so it matches the codes on the booking page. */
export function BerthDiagram({ bus, className }) {
  const decks = busDecks(bus);
  if (decks.length === 0) return null;
  const { left, right } = layoutOf(bus);
  const wide = left + right >= 4;
  const hasBlocked = (bus.blocked ?? []).length > 0;
  const wheelDeck = decks.find((d) => d.id === "L")?.id ?? decks[0].id;

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={describe(bus, decks)}
        className={cn(
          "grid gap-3 sm:gap-6",
          decks.length === 2 ? (wide ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2") : "grid-cols-1 sm:max-w-[360px]",
        )}
      >
        {decks.map((deck) => (
          <div key={deck.id} className="rounded-lg border border-line-strong bg-bg p-2.5 sm:p-5">
            <div className="text-[14px] font-medium">{deck.name}</div>
            <div className="mt-3 flex h-9 items-center justify-between rounded-sm bg-surface px-2.5 text-[13px] text-muted">
              <span className="flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 12V2M3 6l4-4 4 4" />
                </svg>
                Front
              </span>
              {deck.id === wheelDeck && <SteeringWheel />}
            </div>
            <div className="mt-3 grid gap-2">
              {deckRows(bus, deck.id).map((row) => (
                <div
                  key={row.left[0] ?? row.right[0]}
                  className="grid"
                  style={{ gridTemplateColumns: `minmax(0,${left}fr) minmax(8px,0.5fr) minmax(0,${right}fr)` }}
                >
                  <Group bus={bus} codes={row.left} small={wide} />
                  <span />
                  <Group bus={bus} codes={row.right} small={wide} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {hasBlocked && (
        <p className="meta mt-3 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-[22px] w-[16px] rounded-sm border border-line-strong bg-[repeating-linear-gradient(135deg,var(--color-surface)_0_4px,transparent_4px_8px)]"
          />
          Not for sale
        </p>
      )}
    </div>
  );
}
