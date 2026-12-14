"use client";

import { useEffect } from "react";

export default function AdminError({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="card max-w-2xl p-6" role="alert">
      <h1 className="text-[28px] font-normal leading-tight tracking-[-0.03em]">This page could not load</h1>
      <p className="mt-3">
        The data could not be read. Check that the database is reachable and that supabase/schema.sql has been run, then
        try again.
      </p>
      {error?.message ? <p className="meta mt-2 break-words">{error.message}</p> : null}
      <button type="button" className="btn btn-secondary mt-5" onClick={() => retry?.()}>
        Try again
      </button>
    </div>
  );
}
