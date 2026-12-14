// Small building blocks for admin pages. Server-safe (no hooks), also usable in client components.
import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "@/app/admin/_lib/format";

export function PageHeader({ title, description, actions }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[30px] font-normal leading-tight tracking-[-0.03em] sm:text-[36px]">{title}</h1>
        {description ? <p className="meta mt-1.5">{description}</p> : null}
      </div>
      {actions ? <div className="no-print flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

export function Section({ title, description, actions, children, className, id }) {
  return (
    <section className={cn("mt-10 first:mt-0", className)} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id={id ? `${id}-title` : undefined} className="h3">
            {title}
          </h2>
          {description ? <p className="meta mt-0.5">{description}</p> : null}
        </div>
        {actions ? <div className="no-print flex flex-wrap items-center gap-3">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function DbNotice() {
  return (
    <div className="card max-w-2xl p-6">
      <h2 className="h3">The database is not connected</h2>
      <p className="mt-2">
        Set <code className="text-[15px]">SUPABASE_URL</code> and <code className="text-[15px]">SUPABASE_SECRET_KEY</code> in{" "}
        <code className="text-[15px]">.env.local</code>, run <code className="text-[15px]">supabase/schema.sql</code> and
        then <code className="text-[15px]">supabase/002_admin_network.sql</code> in the Supabase SQL editor, then restart the app.
      </p>
      <p className="meta mt-3">
        To fill the database with demo bookings and expenses, run <code>npm run seed</code>.
      </p>
    </div>
  );
}

const PILL = {
  confirmed: "bg-ok-soft text-ok",
  pending: "bg-warn-soft text-warn",
  cancelled: "bg-danger-soft text-danger",
  expired: "bg-surface text-muted",
};

export function StatusPill({ status }) {
  return <span className={cn("pill whitespace-nowrap", PILL[status] ?? "bg-surface text-muted")}>{STATUS_LABELS[status] ?? status}</span>;
}

/** Bordered container that scrolls sideways on narrow screens (the page itself never does). */
export function TableWrap({ label, children, className }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("relative overflow-x-auto rounded-md border border-line bg-paper", className)}
    >
      {children}
    </div>
  );
}

export function Table({ children, className }) {
  return (
    <table className={cn("w-full border-collapse text-[15px] [&_tbody_tr:last-child>*]:border-b-0", className)}>
      {children}
    </table>
  );
}

export function Th({ children, num, className, scope = "col", ...rest }) {
  return (
    <th
      scope={scope}
      className={cn(
        "whitespace-nowrap border-b border-line px-3 py-2.5 text-[13px] font-medium text-muted first:pl-4 last:pr-4",
        num ? "text-right" : "text-left",
        scope === "row" && "text-[15px] font-normal text-ink",
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export function Td({ children, num, className, ...rest }) {
  return (
    <td
      className={cn(
        "border-b border-line px-3 py-2.5 align-top first:pl-4 last:pr-4",
        num && "whitespace-nowrap text-right tabular-nums",
        className,
      )}
      {...rest}
    >
      {children}
    </td>
  );
}

/** KPI tiles: [{ label, value, note? }] */
export function KpiGrid({ items, className }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5", className)}>
      {items.map((item) => (
        <div key={item.label} className="card min-w-0 px-4 py-4">
          <dt className="text-[13px] font-medium text-muted">{item.label}</dt>
          <dd className="mt-1.5 text-[24px] font-medium leading-tight tracking-[-0.02em] tabular-nums [overflow-wrap:anywhere] sm:text-[26px]">{item.value}</dd>
          {item.note ? <dd className="mt-1 text-[13px] text-muted">{item.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export function Empty({ children }) {
  return <p className="rounded-md border border-line bg-paper px-4 py-6 text-center text-muted">{children}</p>;
}
