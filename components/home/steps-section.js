import { busDecks, layoutOf } from "@/lib/trips";

/** "a lower or upper berth, single or double": only the choices the active coaches offer. */
function berthChoice(net) {
  const buses = net.buses.filter((b) => b.active);
  const decks = new Set(buses.flatMap((b) => busDecks(b).map((d) => d.id)));
  const sizes = new Set(buses.flatMap((b) => [layoutOf(b).left, layoutOf(b).right]));
  const deck = decks.size === 2 ? "a lower or upper berth" : "a berth";
  const size = sizes.size === 2 ? ", single or double," : "";
  return `${deck}${size}`;
}

function steps(net) {
  return [
    {
      title: "Pick your berth on the seat map",
      text: `Choose ${berthChoice(net)} from the ones still free on your coach.`,
    },
    {
      title: "Pay by UPI",
      text: `We hold your berths for ${net.settings.holdMinutes} minutes while you pay with any UPI app.`,
    },
    {
      title: "Get the ticket on WhatsApp",
      text: "The ticket comes to your WhatsApp number as soon as the payment goes through.",
    },
    {
      title: "Track the bus live",
      text: "On the day of travel, open the live map to see where your coach is.",
    },
  ];
}

export function StepsSection({ net }) {
  return (
    <section aria-labelledby="steps-title" className="border-t border-line py-20 lg:py-28">
      <div className="wrap">
        <h2 id="steps-title" className="h2">
          Book in four steps
        </h2>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps(net).map((step, i) => (
            <li key={step.title} className="card flex flex-col p-6">
              <span
                aria-hidden="true"
                className="grid h-10 w-10 place-items-center rounded-full bg-action-soft text-[15px] font-medium text-action"
              >
                {i + 1}
              </span>
              <h3 className="h3 mt-10">{step.title}</h3>
              <p className="mt-2 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
