import Link from "next/link";
import { connection } from "next/server";
import { Logo } from "./logo";
import { BRAND } from "@/lib/config";
import { getNetwork } from "@/lib/network";
import { activeStops, buildNetwork, contact } from "@/lib/trips";
import { coachModel, listNames, liveServices, runsDaily } from "@/components/booking/trip-params";

/** The live network; the footer is on every page, so a database error falls back to the defaults. */
async function loadNetwork() {
  try {
    return await getNetwork();
  } catch (err) {
    console.error("footer: getNetwork failed", err);
    return buildNetwork();
  }
}

/** ", every day and every night" when every service runs daily; "" otherwise. */
function everyDay(net) {
  const services = liveServices(net);
  if (!services.length || !services.every(runsDaily)) return "";
  const shifts = new Set(services.map((s) => s.shift));
  if (shifts.has("day") && shifts.has("night")) return ", every day and every night";
  return shifts.has("night") ? ", every night" : ", every day";
}

export async function SiteFooter() {
  // The footer reads the live network, so every page that shows it is rendered per request.
  await connection();
  const net = await loadNetwork();
  const { phone, phoneHref, whatsappHref } = contact(net);
  const stops = activeStops(net).map((s) => s.name);
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-inv text-inv-ink no-print">
      <div className="wrap grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo tone="dark" />
          {stops.length >= 2 && (
            <p className="mt-5 max-w-sm text-inv-muted">
              {coachModel(net)} coaches between {listNames(stops)}
              {everyDay(net)}.
            </p>
          )}
        </div>
        <div className="md:col-span-3">
          <h3 className="text-[14px] font-medium text-inv-muted">Help</h3>
          <ul className="mt-2">
            <li><Link className="link inline-flex min-h-11 items-center" href="/manage">Manage booking</Link></li>
            <li><Link className="link inline-flex min-h-11 items-center" href="/track">Track your bus</Link></li>
            <li><Link className="link inline-flex min-h-11 items-center" href="/#book">Book a berth</Link></li>
          </ul>
        </div>
        <div className="md:col-span-4">
          <h3 className="text-[14px] font-medium text-inv-muted">Contact</h3>
          <ul className="mt-2">
            <li><a className="link inline-flex min-h-11 items-center" href={phoneHref}>Call {phone}</a></li>
            <li><a className="link inline-flex min-h-11 items-center" href={whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp {phone}</a></li>
          </ul>
        </div>
      </div>
      <div className="wrap flex flex-col gap-2 border-t border-inv-surface py-3 text-[14px] text-inv-muted sm:flex-row sm:justify-between">
        <span>© {year} {BRAND.legalName}</span>
        <Link className="link inline-flex min-h-11 items-center" href="/credits">Photographs via Wikimedia Commons</Link>
      </div>
    </footer>
  );
}
