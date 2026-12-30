"use client";

import { useActionState } from "react";
import { createFirstAdmin, type AuthFormState } from "@/lib/auth-actions";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20";

export function SetupForm() {
  const [state, action, pending] = useActionState(createFirstAdmin, null as AuthFormState);

  return (
    <form action={action} className="mt-8 space-y-4">
      <label className="block text-sm font-medium text-navy">
        Name
        <input className={`${controlClassName} mt-2`} type="text" name="name" required />
      </label>
      <label className="block text-sm font-medium text-navy">
        Email
        <input
          className={`${controlClassName} mt-2`}
          type="email"
          name="email"
          autoComplete="username"
          required
        />
      </label>
      <label className="block text-sm font-medium text-navy">
        Password
        <input
          className={`${controlClassName} mt-2`}
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
      >
        {pending ? "Creating admin…" : "Create admin account"}
      </button>
    </form>
  );
}
