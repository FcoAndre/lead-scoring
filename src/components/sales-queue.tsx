import { decisionLabel } from "@/lib/handoff";
import type { SalesItem } from "@/lib/handoffs";
import { hubSpotContactUrl, hubSpotDealUrl } from "@/lib/hubspot-links";
import { bandLabel } from "@/lib/score";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "short",
  timeStyle: "short",
});

function slaLabel(dueAt: string) {
  if (!dueAt) return "No SLA";
  const remaining = new Date(dueAt).getTime() - Date.now();
  if (remaining <= 0) return "SLA overdue";
  const hours = Math.floor(remaining / (60 * 60 * 1000));
  const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
  return `${hours}h ${minutes}m left`;
}

export function SalesQueue({ items }: { items: SalesItem[] }) {
  if (items.length === 0) {
    return (
      <section className="mt-10 rounded-xl border border-line bg-card p-6 sm:p-8">
        <h2 className="text-3xl font-semibold tracking-tight text-navy">No SQL handoffs yet.</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
          Approved sales-qualified leads appear here with the brief and the first-touch SLA.
        </p>
      </section>
    );
  }

  return (
    <ol className="mt-8 space-y-4">
      {items.map((item) => (
        <li key={item.id} className="rounded-xl border border-line bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-navy">{item.name}</h2>
              <p className="mt-1 text-sm text-muted">
                {item.role || "No title"} · {item.company || item.email}
              </p>
            </div>
            <p className="rounded-full bg-hot-soft px-2.5 py-1 text-xs font-medium tracking-wide text-hot uppercase">
              {slaLabel(item.slaDueAt)}
            </p>
          </div>
          <p className="mt-4 text-sm leading-6 text-foreground">{item.handoffNote}</p>
          <p className="mt-3 text-sm leading-6 text-navy">First question: {item.firstQuestion}</p>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted">Decision</dt>
              <dd>{decisionLabel[item.decision]}</dd>
            </div>
            <div>
              <dt className="text-muted">Score</dt>
              <dd>
                {typeof item.score === "number" && item.band
                  ? `${item.score} · ${bandLabel[item.band]}`
                  : "No score"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Deal</dt>
              <dd>
                {item.hubspotDealId ? (
                  <a
                    href={hubSpotDealUrl(item.hubspotDealId)}
                    className="text-blue hover:text-navy"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in HubSpot
                  </a>
                ) : (
                  "Not created"
                )}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-muted">
            Approved {item.approvedAt ? timeFormat.format(new Date(item.approvedAt)) : ""}
            {item.slaDueAt ? ` · due ${timeFormat.format(new Date(item.slaDueAt))}` : ""}
            {item.hubspotContactId ? (
              <>
                {" · "}
                <a
                  href={hubSpotContactUrl(item.hubspotContactId)}
                  className="text-blue hover:text-navy"
                  target="_blank"
                  rel="noreferrer"
                >
                  Contact in HubSpot
                </a>
              </>
            ) : null}
          </p>
        </li>
      ))}
    </ol>
  );
}
