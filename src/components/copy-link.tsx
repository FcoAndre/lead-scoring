"use client";

import { useState } from "react";

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const href = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <a
        href={path}
        className="min-w-0 flex-1 truncate rounded-lg border border-line bg-white px-3 py-2 text-sm text-navy underline-offset-2 hover:underline"
      >
        {path}
      </a>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-line bg-white px-3 text-sm font-medium text-navy transition hover:border-navy"
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
