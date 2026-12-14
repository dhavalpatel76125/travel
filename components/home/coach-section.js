import { busDecks, capacity, contact, deckRows, isBlocked } from "@/lib/trips";
import { listNames, numberWord } from "@/components/booking/trip-params";
import { BerthDiagram } from "./berth-diagram";

// How each layout reads to a passenger. Keys match LAYOUTS in lib/config.js.
const LAYOUT_FACTS = {
  "1+2": { term: "2+1 berths", text: "A single berth on one side of the aisle, a double berth on the other." },
  "1+1": { term: "1+1 berths", text: "A single berth on each side of the aisle." },
  "2+2": { term: "2+2 berths", text: "A double berth on each side of the aisle." },
};

/** Same berth plan: layout, rows per deck and the berths not for sale. */
function planKey(bus) {
  return [bus.layout, bus.lower_rows, bus.upper_rows, [...(bus.blocked ?? [])].sort().join(",")].join("|");
}

function sellableOnDeck(bus, deckId) {
  return deckRows(bus, deckId)
    .flatMap((r) => [...r.left, ...r.right])
    .filter((code) => !isBlocked(bus, code)).length;
}

function layoutFacts(buses) {
  const layouts = [...new Set(buses.map((b) => b.layout))].filter((l) => LAYOUT_FACTS[l]);
  return layouts.map((l) => {
    const fact = LAYOUT_FACTS[l];
    if (layouts.length === 1) return fact;
    const names = buses.filter((b) => b.layout === l).map((b) => b.name);
    return { term: fact.term, text: `${fact.text} On ${listNames(names)}.` };
  });
}

function deckFact(bus) {
  const decks = busDecks(bus);
  if (decks.length === 2) {
    return {
      term: "Two decks",
      text: `${sellableOnDeck(bus, "L")} berths on the lower deck and ${sellableOnDeck(bus, "U")} on the upper deck.`,
    };
  }
  if (decks.length === 1) {
    return { term: "One deck", text: `${sellableOnDeck(bus, decks[0].id)} berths on the ${decks[0].name.toLowerCase()}.` };
  }
  return null;
}

function leadText(buses, bus) {
  const n = buses.length;
  const same = buses.every((b) => planKey(b) === planKey(bus));
  if (n === 1) return "This is the berth plan you pick from when you book.";
  if (same) {
    const all = n === 2 ? "Both coaches have" : `All ${numberWord(n).toLowerCase()} coaches have`;
    return `${all} the same layout. This is the berth plan you pick from when you book.`;
  }
  return `This is the berth plan of ${bus.name}. The booking page shows the plan of the coach on your trip.`;
}

export function CoachSection({ net }) {
  const buses = net.buses.filter((b) => b.active);
  const bus = buses[0];
  if (!bus) return null;
  const { phone, phoneHref } = contact(net);
  const facts = [
    ...layoutFacts(buses),
    deckFact(bus),
    { term: "AC", text: "Air-conditioned on every trip, day and night." },
    { term: "Live tracking", text: "See on a map where your coach is before you reach the stop." },
  ].filter(Boolean);

  return (
    <section id="coach" aria-labelledby="coach-title" className="border-y border-line bg-paper py-20 lg:py-28">
      <div className="wrap grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-8">
        <div className="lg:col-span-5">
          <h2 id="coach-title" className="h2">
            {bus.model || "AC sleeper"} coach with {capacity(bus)} berths
          </h2>
          <p className="lead mt-5 text-muted">{leadText(buses, bus)}</p>
          <dl className="mt-10 divide-y divide-line border-y border-line">
            {facts.map((fact) => (
              <div key={fact.term} className="grid gap-1 py-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-6">
                <dt className="font-medium">{fact.term}</dt>
                <dd className="text-muted">{fact.text}</dd>
              </div>
            ))}
            <div className="grid gap-1 py-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-6">
              <dt className="font-medium">24/7 support</dt>
              <dd className="text-muted">
                Call{" "}
                <a className="link text-ink" href={phoneHref}>
                  {phone}
                </a>{" "}
                at any hour.
              </dd>
            </div>
          </dl>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <BerthDiagram bus={bus} />
        </div>
      </div>
    </section>
  );
}
