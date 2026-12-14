import Link from "next/link";

export function Logo({ tone = "light" }) {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 shrink-0" aria-label="L D Tours & Travels, home">
      <span
        aria-hidden="true"
        className={
          "grid h-9 w-9 place-items-center rounded-sm text-[15px] font-semibold tracking-tight " +
          (tone === "dark" ? "bg-inv-ink text-inv" : "bg-action text-action-ink")
        }
      >
        LD
      </span>
      <span className="text-[19px] font-medium tracking-[-0.02em] whitespace-nowrap">L D Tours &amp; Travels</span>
    </Link>
  );
}
