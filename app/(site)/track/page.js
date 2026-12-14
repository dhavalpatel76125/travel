import Form from "next/form";
import { redirect } from "next/navigation";
import { normalizePnr } from "@/components/ticket/booking-utils";
import { loadContact } from "@/components/ticket/load-booking";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Track your bus",
  description: "Enter your PNR to see where your L D Tours & Travels coach is on the Rajkot to Surat route.",
};

export default async function TrackPage({ searchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp?.pnr) ? sp.pnr[0] : sp?.pnr;

  let error = "";
  if (typeof raw === "string") {
    const pnr = normalizePnr(raw);
    if (pnr) redirect(`/track/${pnr}`);
    error = raw.trim()
      ? "Enter the PNR using letters and numbers only, for example LD3F9A1C."
      : "Enter the PNR from your ticket, for example LD3F9A1C.";
  }
  const { phone, phoneHref } = await loadContact();

  return (
    <div className="wrap py-10 md:py-16">
      <div className="max-w-2xl">
        <h1 className="h2">Track your bus</h1>
        <p className="lead mt-4 text-muted">
          Enter the PNR from your ticket to see where the coach is on the route and when it reaches each stop.
        </p>

        <Form action="/track" noValidate className="card mt-8 p-5 sm:p-7">
          <label htmlFor="track-pnr" className="label">
            PNR
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="track-pnr"
              name="pnr"
              className="field sm:flex-1"
              defaultValue={typeof raw === "string" ? raw : ""}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={16}
              required
              aria-invalid={error ? "true" : undefined}
              aria-describedby={error ? "track-pnr-error" : "track-pnr-hint"}
            />
            <button type="submit" className="btn btn-primary btn-lg">
              Track bus
            </button>
          </div>
          {error ? (
            <p id="track-pnr-error" className="field-error">
              {error}
            </p>
          ) : (
            <p id="track-pnr-hint" className="meta mt-1.5">
              On your ticket, for example LD3F9A1C
            </p>
          )}
        </Form>

        <p className="mt-6 text-[15px]">
          Without the PNR, call or WhatsApp{" "}
          <a href={phoneHref} className="link font-medium">
            {phone}
          </a>
          , 24 hours a day.
        </p>
      </div>
    </div>
  );
}
