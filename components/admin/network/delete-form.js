"use client";

import { useActionState, useState } from "react";
import { submitTo } from "./submit";

/** Two-step delete: "Delete …" then "Confirm delete". The server action refuses with { error } when it is not allowed. */
export function DeleteForm({ action, code, buttonLabel, question }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [confirming, setConfirming] = useState(false);

  return (
    <form onSubmit={submitTo(formAction)}>
      <input type="hidden" name="code" value={code} />
      {confirming ? (
        <div className="max-w-xl rounded-md border border-line-strong p-4">
          <p>{question} This cannot be undone.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" className="btn btn-danger" disabled={pending}>
              {pending ? "Deleting" : "Confirm delete"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={pending}>
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
          {buttonLabel}
        </button>
      )}
      <div role="status" className="text-[14px]">
        {state?.error ? <p className="mt-4 max-w-xl rounded-sm bg-danger-soft px-4 py-3 text-danger">{state.error}</p> : null}
      </div>
    </form>
  );
}
