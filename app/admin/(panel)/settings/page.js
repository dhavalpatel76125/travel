import { loadNetwork } from "@/app/admin/_lib/network-admin";
import { PageHeader } from "@/components/admin/ui";
import { NetworkNotice, SavedLine, param } from "@/components/admin/network/parts";
import { SettingsForm } from "@/components/admin/network/settings-form";
import { saveSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }) {
  const sp = await searchParams;
  const { state, net } = await loadNetwork();
  const header = (
    <PageHeader title="Settings" description="Contact numbers, booking limits, GST and the refund rules for cancellations." />
  );
  if (state !== "ready") {
    return (
      <>
        {header}
        <NetworkNotice state={state} />
      </>
    );
  }

  const s = net.settings;
  const rules = [...(s.refundRules ?? [])].sort((a, b) => b.minHours - a.minHours);

  return (
    <>
      {header}
      <SavedLine message={param(sp, "saved", /^settings$/) ? "Settings saved." : ""} />
      <SettingsForm
        action={saveSettingsAction}
        initial={{
          phone: s.phone ?? "",
          whatsapp: s.whatsapp ?? "",
          holdMinutes: String(s.holdMinutes ?? ""),
          bookingDaysAhead: String(s.bookingDaysAhead ?? ""),
          maxSeatsPerBooking: String(s.maxSeatsPerBooking ?? ""),
          gstRate: String(s.gstRate ?? ""),
          refundRules: rules.length ? rules : [{ minHours: 0, percent: 0 }],
        }}
      />
    </>
  );
}
