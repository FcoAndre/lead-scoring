import type { Metadata } from "next";
import { EmailStart } from "@/components/email-start";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { listEmailRuns } from "@/lib/email-runs";
import { listLeads } from "@/lib/leads";

export const metadata: Metadata = {
  title: "Email — FAS",
  description: "Describe the result, then review the agent plan and the draft.",
};

export const instant = false;

export default async function EmailPage() {
  await requireModule("email");
  const [leads, runs] = await Promise.all([listLeads(), listEmailRuns()]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="email" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Agent</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Next action
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Write the result, or start from a scored lead. The agent reads the context, chooses the
          action, shows the journey, and drafts the email. A person approves the draft.
        </p>
        {leads.ok && runs.ok ? (
          <EmailStart leads={leads.leads} runs={runs.runs} />
        ) : (
          <p className="mt-8 text-sm text-danger">
            {!leads.ok ? leads.message : !runs.ok ? runs.message : "Could not load this desk."}
          </p>
        )}
      </main>
    </div>
  );
}
