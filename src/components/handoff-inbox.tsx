import Link from "next/link";
import { bandLabel } from "@/lib/score";
import type { InboxItem } from "@/lib/handoffs";

const bandClassName = {
  hot: "bg-hot-soft text-hot",
  warm: "bg-warm-soft text-warm",
  cold: "bg-cold-soft text-cold",
} as const;

export function HandoffInbox({ items }: { items: InboxItem[] }) {
  if (items.length === 0) {
    return (
      <section className="mt-10 rounded-xl border border-line bg-card p-6 sm:p-8">
        <h2 className="text-3xl font-semibold tracking-tight text-navy">The inbox is clear.</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
          New HubSpot leads and scored requests show up here until a review is approved.
        </p>
        <Link
          href="/form2"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy"
        >
          Send a HubSpot request
        </Link>
      </section>
    );
  }

  return (
    <ol className="mt-8 space-y-4">
      {items.map((item) => (
        <li key={item.key}>
          <Link
            href={`/handoff/${item.key}`}
            className="block rounded-xl border border-line bg-card p-5 transition hover:border-blue sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-navy">{item.name}</h2>
                <p className="mt-1 text-sm text-muted">
                  {item.role || "No title"} · {item.company || "No company"}
                </p>
              </div>
              {typeof item.score === "number" && item.band ? (
                <p
                  className={`rounded-full px-2.5 py-1 text-xs font-medium tracking-wide uppercase ${bandClassName[item.band]}`}
                >
                  {item.score} · {bandLabel[item.band]}
                </p>
              ) : (
                <p className="rounded-full bg-cold-soft px-2.5 py-1 text-xs font-medium tracking-wide text-cold uppercase">
                  No score
                </p>
              )}
            </div>
            <p className="mt-4 text-sm text-muted">
              {item.email} · {item.source === "hubspot" ? "HubSpot" : "Queue"} ·{" "}
              {item.lifecycleStage || "lead"}
            </p>
          </Link>
        </li>
      ))}
    </ol>
  );
}
