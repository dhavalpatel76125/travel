"use client";

import { useActionState } from "react";

export function LoginForm({ action }) {
  const [state, formAction, pending] = useActionState(action, {});
  const error = state?.error;
  return (
    <form action={formAction} noValidate className="mt-6">
      <label htmlFor="password" className="label">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        className="field"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? "password-error" : undefined}
      />
      {error ? (
        <p id="password-error" className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary btn-lg mt-6 w-full" disabled={pending}>
        {pending ? "Logging in" : "Log in"}
      </button>
    </form>
  );
}
