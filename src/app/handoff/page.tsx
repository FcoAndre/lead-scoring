import type { Metadata } from "next";
import { HandoffInbox } from "@/components/handoff-inbox";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { listHandoffInbox } from "@/lib/handoffs";

export const metadata: Metadata = {
  title: "Handoff — FAS",
  description: "Review HubSpot leads before marketing qualifies them or sales takes them.",
};

export const instant = false;

export default async function HandoffPage() {
  await requireModule("handoff");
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
        <ol className="mt-8 grid gap-3 sm:grid-cols-3">
          <li className="rounded-xl border border-line bg-card p-4">
            <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">01 Hub</p>
            <p className="mt-2 text-sm leading-6 text-foreground">
              Read the score, the title, the budget, and the problem.
            </p>
          </li>
          <li className="rounded-xl border border-line bg-card p-4">
            <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">02 Review</p>
            <p className="mt-2 text-sm leading-6 text-foreground">
              Choose nurture, MQL, SQL, or unqualified. Change the proposal if needed.
            </p>
          </li>
          <li className="rounded-xl border border-line bg-card p-4">
            <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">03 HubSpot</p>
            <p className="mt-2 text-sm leading-6 text-foreground">
              Approval writes lifecycle, lead status, a note, and a deal for SQL.
            </p>
          </li>
        </ol>
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-line p-4">
            <dt className="font-medium text-navy">MQL</dt>
            <dd className="mt-1 leading-6 text-muted">Score 40+, and a problem in at least one sentence.</dd>
          </div>
          <div className="rounded-xl border border-line p-4">
            <dt className="font-medium text-navy">SQL</dt>
            <dd className="mt-1 leading-6 text-muted">
              Score 70+, defined budget, a title that can influence budget, and a clear problem.
            </dd>
          </div>
        </dl>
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
