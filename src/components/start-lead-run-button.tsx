"use client";

import { useLayoutEffect, useState } from "react";
import { startLeadRun } from "@/lib/email-runs";

export function StartLeadRunButton({
  leadId,
  label = "Next action",
}: {
  leadId: string;
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    return () => {
      setPending(false);
    };
  }, []);

  async function onClick() {
    setPending(true);
    setError(null);
    const result = await startLeadRun(leadId);
    setPending(false);
    if (result && !result.ok) setError(result.message);
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
      >
        {pending ? "Reading the lead…" : label}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
