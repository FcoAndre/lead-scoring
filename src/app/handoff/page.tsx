import type { Metadata } from "next";
import { HandoffInbox } from "@/components/handoff-inbox";
import { SiteHeader } from "@/components/site-header";
import { listHandoffInbox } from "@/lib/handoffs";

export const metadata: Metadata = {
  title: "Handoff — FAS",
  description: "Review HubSpot leads before marketing qualifies them or sales takes them.",
};

export const instant = false;

export default async function HandoffPage() {
  const result = await listHandoffInbox();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="handoff" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Lifecycle</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Handoff desk
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Scoring ranks the request. This desk decides the next HubSpot stage. A proposal is
          prepared, a person approves it, and only then does the CRM change.
        </p>
        {result.ok ? (
          <>
            {result.notice ? <p className="mt-6 text-sm text-muted">{result.notice}</p> : null}
            <HandoffInbox items={result.items} />
          </>
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
