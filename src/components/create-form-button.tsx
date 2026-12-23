"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createForm } from "@/lib/forms";

export function CreateFormButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setPending(true);
    setError(null);
    const result = await createForm();
    setPending(false);

    if (!result.ok) {
      setError(result.message ?? "Could not create this form. Try again.");
      return;
    }

    router.push(`/formbuilder/${result.form.id}`);
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
      >
        {pending ? "Creating…" : "New form"}
      </button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
