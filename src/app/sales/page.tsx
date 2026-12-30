import type { Metadata } from "next";
import { SalesQueue } from "@/components/sales-queue";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { listSalesHandoffs } from "@/lib/handoffs";

export const metadata: Metadata = {
  title: "Sales — FAS",
  description: "Approved SQL handoffs, with the brief and the first-touch SLA.",
};

export const instant = false;

export default async function SalesPage() {
  await requireModule("sales");
  const result = await listSalesHandoffs();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="sales" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Sales</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          SQL queue
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Each approved SQL lead carries the handoff note, the first question, the HubSpot deal,
          and a 4-hour clock for the first sales touch. HubSpot stays the official record.
        </p>
        {result.ok ? (
          <SalesQueue items={result.items} />
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
