import type { Metadata } from "next";
import { HandoffReview } from "@/components/handoff-review";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { getHandoffReview } from "@/lib/handoffs";

export const metadata: Metadata = {
  title: "Review handoff — FAS",
  description: "Approve or change the next lifecycle step for a HubSpot lead.",
};

export const instant = false;

export default async function HandoffReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireModule("handoff");
  const { id } = await params;
  const result = await getHandoffReview(id);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="handoff" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Review</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Qualify the lead
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Read the record, change the decision if needed, then approve. HubSpot stays unchanged
          until that approval.
        </p>
        {result.ok ? (
          <HandoffReview review={result.review} />
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
