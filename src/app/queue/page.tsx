import type { Metadata } from "next";
import { LeadBoard } from "@/components/lead-board";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { hasModule } from "@/lib/modules";
import { listLeads } from "@/lib/leads";

export const metadata: Metadata = {
  title: "Queue — FAS",
  description: "Leads sorted by qualification score.",
};

export const instant = false;

export default async function QueuePage() {
  const user = await requireModule("queue");
  const result = await listLeads();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="queue" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Scoring</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Queue by score
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Validation only lets a complete request through. The score adds budget, company size,
          title, and the problem. In the problem, words such as automation, funnel, urgency, and
          revenue raise the score.
        </p>
        {result.ok ? (
          <LeadBoard leads={result.leads} canStartEmail={hasModule(user, "email")} />
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
