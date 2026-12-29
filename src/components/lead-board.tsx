import Link from "next/link";
import { ScoreFactors } from "@/components/score-detail";
import {
  budgetLabel,
  buyingRoleLabel,
  channelLabel,
  companySizeLabel,
  countryLabel,
  industryLabel,
  timelineLabel,
} from "@/lib/lead";
import { bandLabel, type ScoredLead } from "@/lib/score";

const bandClassName = {
  hot: "bg-hot-soft text-hot",
  warm: "bg-warm-soft text-warm",
  cold: "bg-cold-soft text-cold",
} as const;

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "short",
  timeStyle: "short",
});

export function LeadBoard({ leads }: { leads: ScoredLead[] }) {
  if (leads.length === 0) {
    return (
      <section className="mt-10 rounded-xl border border-line bg-card p-6 sm:p-8">
        <h2 className="text-3xl font-semibold tracking-tight text-navy">The queue is still empty.</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
          Each valid submission is saved and shows up here with its score.
        </p>
        <Link
          href="/form"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy"
        >
          Send a request
        </Link>
      </section>
    );
  }

  return (
    <div className="mt-8">
      <p className="text-sm text-muted">
        {leads.length === 1 ? "1 lead" : `${leads.length} leads`} · sorted by score · Hot 70–100 ·
        Warm 40–69 · Cold 0–39
      </p>
      <ol className="mt-4 space-y-4">
        {leads.map((lead, index) => (
          <li key={lead.id} className="rounded-xl border border-line bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm tabular-nums text-muted">#{index + 1}</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-navy">{lead.name}</h2>
                <p className="mt-1 text-sm text-muted">
                  {lead.role} · {lead.company}
                </p>
              </div>
              <p
                className={`rounded-full px-2.5 py-1 text-xs font-medium tracking-wide uppercase ${bandClassName[lead.band]}`}
              >
                {lead.score} · {bandLabel[lead.band]}
              </p>
            </div>

            <p className="mt-4 text-sm leading-6 text-foreground">{lead.explanation}</p>

            <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted">Email</dt>
                <dd>{lead.email}</dd>
              </div>
              <div>
                <dt className="text-muted">Size</dt>
                <dd>{companySizeLabel(lead.companySize)}</dd>
              </div>
              <div>
                <dt className="text-muted">Budget</dt>
                <dd>{budgetLabel(lead.budget)}</dd>
              </div>
              {lead.phone ? (
                <div>
                  <dt className="text-muted">Phone</dt>
                  <dd>{lead.phone}</dd>
                </div>
              ) : null}
              {lead.country ? (
                <div>
                  <dt className="text-muted">Country</dt>
                  <dd>{countryLabel(lead.country)}</dd>
                </div>
              ) : null}
              {lead.industry ? (
                <div>
                  <dt className="text-muted">Industry</dt>
                  <dd>{industryLabel(lead.industry)}</dd>
                </div>
              ) : null}
              {lead.buyingRole ? (
                <div>
                  <dt className="text-muted">Buying role</dt>
                  <dd>{buyingRoleLabel(lead.buyingRole)}</dd>
                </div>
              ) : null}
              {lead.timeline ? (
                <div>
                  <dt className="text-muted">Timeline</dt>
                  <dd>{timelineLabel(lead.timeline)}</dd>
                </div>
              ) : null}
              {lead.preferredChannel ? (
                <div>
                  <dt className="text-muted">Reply</dt>
                  <dd>{channelLabel(lead.preferredChannel)}</dd>
                </div>
              ) : null}
              {typeof lead.marketingConsent === "boolean" ? (
                <div>
                  <dt className="text-muted">Marketing consent</dt>
                  <dd>
                    {lead.marketingConsent ? "Yes" : "No"}
                    {lead.marketingConsentAt
                      ? ` · ${timeFormat.format(new Date(lead.marketingConsentAt))}`
                      : ""}
                  </dd>
                </div>
              ) : null}
              {lead.privacyAcceptedAt ? (
                <div>
                  <dt className="text-muted">Privacy accepted</dt>
                  <dd>
                    {timeFormat.format(new Date(lead.privacyAcceptedAt))}
                    {lead.privacyPolicyVersion ? ` · ${lead.privacyPolicyVersion}` : ""}
                  </dd>
                </div>
              ) : null}
            </dl>

            <p className="mt-4 text-sm leading-6 text-foreground">{lead.need}</p>

            <div className="mt-5 border-t border-line pt-5">
              <ScoreFactors score={lead} />
            </div>

            <p className="mt-4 text-xs text-muted">
              Validation passed · {timeFormat.format(new Date(lead.createdAt))}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
