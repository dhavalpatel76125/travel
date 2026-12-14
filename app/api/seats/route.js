// GET /api/seats?service=LD101&date=<trip date>&from=RJT&to=STV
// Berths taken on one trip for the part of the route from -> to. Used by the berth map to stay live.
import { getNetwork } from "@/lib/network";
import { getTakenSeats, isDbConfigured } from "@/lib/db";
import { addDays, getService, isISODate, isStop, segmentFor, todayIST } from "@/lib/trips";
import { servesJourney } from "@/components/booking/trip-params";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function fail(status, error) {
  return Response.json({ error }, { status, headers: NO_STORE });
}

export async function GET(request) {
  const sp = new URL(request.url).searchParams;
  const code = (sp.get("service") ?? "").trim().toUpperCase();
  const from = (sp.get("from") ?? "").trim().toUpperCase();
  const to = (sp.get("to") ?? "").trim().toUpperCase();
  const date = (sp.get("date") ?? "").trim();

  let net;
  try {
    net = await getNetwork();
  } catch (err) {
    console.error("api/seats: getNetwork failed", err);
    return fail(500, "Could not load berths");
  }

  const service = getService(net, code);
  if (!service) return fail(400, "Unknown service");
  if (!isStop(net, from) || !isStop(net, to) || !servesJourney(net, code, from, to)) {
    return fail(400, "This service does not run from 'from' to 'to'");
  }
  // `date` is the trip date (departure from the first stop): a night trip boarding after midnight started the day before.
  const today = todayIST();
  const daysAhead = Number(net.settings.bookingDaysAhead) || 0;
  if (!isISODate(date) || date < addDays(today, -2) || date > addDays(today, daysAhead)) {
    return fail(400, "Invalid trip date");
  }

  if (!isDbConfigured()) return fail(503, "Database not configured");

  const [segFrom, segTo] = segmentFor(service, from, to);
  try {
    const rows = await getTakenSeats(code, date, segFrom, segTo);
    const taken = (rows ?? []).map((r) => ({ seat: r.seat, gender: r.gender ?? null }));
    return Response.json({ taken }, { headers: NO_STORE });
  } catch (err) {
    console.error("api/seats: getTakenSeats failed", err);
    return fail(500, "Could not load berths");
  }
}
