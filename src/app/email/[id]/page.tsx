import type { Metadata } from "next";
import { EmailWorkbench } from "@/components/email-workbench";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { getEmailRun } from "@/lib/email-runs";

export const metadata: Metadata = {
  title: "Email draft — FAS",
  description: "Review the agent decision, the journey, and the draft.",
};

export const instant = false;

export default async function EmailRunPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule("email");
  const { id } = await params;
  const result = await getEmailRun(id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="email" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Review</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Review the draft
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Read the context, the decision, and the journey. Edit the draft, ask for a revision, then
          approve it. The hub keeps the record. Nothing is sent.
        </p>
        {result.ok ? (
          <EmailWorkbench key={result.run.updatedAt} run={result.run} />
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
