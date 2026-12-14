import Link from "next/link";

export function AdminBrand() {
  return (
    <Link href="/admin" className="flex min-w-0 items-center gap-2.5" aria-label="L D Tours & Travels admin, dashboard">
      <span
        aria-hidden="true"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-action text-[15px] font-semibold tracking-tight text-action-ink"
      >
        LD
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[16px] font-medium tracking-[-0.01em]">L D Tours &amp; Travels</span>
        <span className="text-[13px] text-muted">Admin</span>
      </span>
    </Link>
  );
}
