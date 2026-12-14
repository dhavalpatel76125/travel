"use client";

import { useActionState } from "react";
import { submitTo } from "./submit";
import { Table, TableWrap, Td, Th } from "@/components/admin/ui";
import { FormFooter, describedBy } from "./parts";

/** pairs: [{ key, label, amount (number or null), usedBy: ["LD101"] }] — every pair of active stops, in stop order. */
export function FaresForm({ action, pairs }) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state?.values ?? {};
  const e = state?.errors ?? {};

  return (
    <form onSubmit={submitTo(formAction)} noValidate>
      <TableWrap label="Fares per berth">
        <Table className="sm:min-w-[560px]">
          <thead>
            <tr>
              <Th>Between</Th>
              <Th>Fare in ₹</Th>
              <Th className="hidden sm:table-cell">Sold on</Th>
            </tr>
          </thead>
          <tbody>
            {pairs.map((p) => {
              const fid = `fare-${p.key}`;
              const value = values[p.key] ?? (p.amount == null ? "" : String(p.amount));
              const missing = p.amount == null && p.usedBy.length > 0;
              return (
                <tr key={p.key}>
                  <Th scope="row" className="align-top">
                    <label htmlFor={fid} className="inline-flex min-h-12 items-center">
                      {p.label}
                    </label>
                    {missing ? (
                      <span className="block pb-2 text-[14px] font-medium text-warn sm:hidden">Fare missing: needed by {p.usedBy.join(", ")}</span>
                    ) : null}
                  </Th>
                  <Td className="w-[1%] py-2">
                    <input
                      id={fid}
                      name={`fare_${p.key}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="No fare"
                      defaultValue={value}
                      className="field w-24 tabular-nums sm:w-36"
                      {...describedBy(fid, { error: e[p.key] })}
                    />
                    {e[p.key] ? (
                      <p id={`${fid}-error`} className="field-error max-w-56">
                        {e[p.key]}
                      </p>
                    ) : null}
                  </Td>
                  <Td className="hidden align-top sm:table-cell">
                    <span className="inline-flex min-h-12 items-center">
                      {missing ? (
                        <span className="font-medium text-warn">Fare missing: needed by {p.usedBy.join(", ")}</span>
                      ) : p.usedBy.length ? (
                        <span className="text-muted">{p.usedBy.join(", ")}</span>
                      ) : (
                        <span className="text-muted">No active timing</span>
                      )}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrap>
      <FormFooter state={state} pending={pending} label="Save fares" pendingLabel="Saving fares" />
    </form>
  );
}
