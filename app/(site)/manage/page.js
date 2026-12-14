import { normalizePnr, refundRuleRows } from "@/components/ticket/booking-utils";
import { loadNetwork } from "@/components/ticket/load-booking";
import { buildNetwork, contact } from "@/lib/trips";
import { ManageBooking } from "./manage-booking";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Manage booking",
  description: "Find your booking with the PNR and mobile number to view the ticket, track the bus or cancel.",
};

export default async function ManagePage({ searchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp?.pnr) ? sp.pnr[0] : sp?.pnr;
  const initialPnr = normalizePnr(raw);
  // The live refund rules and phone; if the network cannot be loaded, the rules table is left out.
  const net = await loadNetwork();
  const { phone, phoneHref } = contact(net ?? buildNetwork());

  return (
    <div className="wrap py-10 md:py-16">
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-8">
          <h1 className="h2">Manage booking</h1>
          <p className="lead mt-4 max-w-2xl text-muted">
            Enter the PNR and the mobile number you booked with to view the ticket, track the bus or cancel.
          </p>
          <div className="mt-8">
            <ManageBooking initialPnr={initialPnr} />
          </div>
        </div>

        <aside aria-labelledby="refund-heading" className="lg:col-span-4 lg:pt-[72px]">
          <h2 id="refund-heading" className="h3">
            Refund rules
          </h2>
          {net ? (
            <table className="mt-4 w-full text-left text-[15px]">
              <caption className="sr-only">Refund by time left before your boarding time</caption>
              <thead>
                <tr className="border-b border-line-strong">
                  <th scope="col" className="py-2 pr-4 font-medium text-muted">
                    Time before boarding
                  </th>
                  <th scope="col" className="py-2 text-right font-medium text-muted">
                    Refund
                  </th>
                </tr>
              </thead>
              <tbody>
                {refundRuleRows(net.settings.refundRules).map(([when, refund]) => (
                  <tr key={when} className="border-b border-line">
                    <td className="py-3 pr-4">{when}</td>
                    <td className="py-3 text-right font-medium whitespace-nowrap">{refund}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-4 text-[15px]">
              The refund rules cannot be loaded right now. Call us to ask about a refund.
            </p>
          )}
          <ul className="meta mt-4 space-y-2">
            <li>The refund is a share of the fare you paid, for all berths on the booking.</li>
            <li>Refunds reach the UPI account you paid from in 5–7 working days.</li>
            <li>After the bus leaves your boarding point, the booking cannot be cancelled.</li>
          </ul>
          <p className="mt-6 text-[15px]">
            For help, call or WhatsApp{" "}
            <a href={phoneHref} className="link font-medium">
              {phone}
            </a>
            , 24 hours a day.
          </p>
        </aside>
      </div>
    </div>
  );
}
