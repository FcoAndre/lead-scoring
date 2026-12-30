"use client";

import Link from "next/link";
import { FormEvent, useLayoutEffect, useState } from "react";
import { StartLeadRunButton } from "@/components/start-lead-run-button";
import { startBriefRun, type EmailRunListItem } from "@/lib/email-runs";
import { bandLabel, type ScoredLead } from "@/lib/score";

const examples = [
  "Reply to this week's hottest inbound leads and book a conversation.",
  "Nurture warm leads who asked for a scored queue, without a hard ask.",
  "Reactivate cold leads who asked for more information.",
];

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "short",
  timeStyle: "short",
});

const bandClassName = {
  hot: "bg-hot-soft text-hot",
  warm: "bg-warm-soft text-warm",
  cold: "bg-cold-soft text-cold",
} as const;

export function EmailStart({
  leads,
  runs,
}: {
  leads: ScoredLead[];
  runs: EmailRunListItem[];
}) {
  const [brief, setBrief] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useLayoutEffect(() => {
    return () => {
      setPending(false);
    };
  }, []);

  async function onBrief(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await startBriefRun(brief);
    setPending(false);
    if (result && !result.ok) setError(result.message);
  }

  const pool = leads.some((lead) => lead.email.endsWith(".example"))
    ? leads.filter((lead) => lead.email.endsWith(".example"))
    : leads;
  const featured = [
    pool.find((lead) => lead.band === "hot"),
    pool.find((lead) => lead.band === "warm"),
    pool.find((lead) => lead.band === "cold"),
  ].filter((lead): lead is ScoredLead => Boolean(lead));

  return (
    <div className="mt-10 grid gap-8">
      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">01 Brief</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy">
          Write the result you need
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          The agent reads the goal, chooses the action, shows the journey, then drafts the email.
          Nothing is sent until you approve.
        </p>
        <form onSubmit={onBrief} className="mt-5">
          <label htmlFor="email-brief" className="text-sm font-medium text-navy">
            Goal
          </label>
          <textarea
            id="email-brief"
            rows={4}
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
            placeholder="Reactivate cold leads who asked for more information."
            className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base leading-6 outline-none focus-visible:border-blue"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setBrief(example)}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-xs text-muted hover:border-blue hover:text-navy"
              >
                {example}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={pending}
            className="mt-5 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
          >
            {pending ? "Reading the brief…" : "Build the draft"}
          </button>
        </form>
      </section>

      <section>
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">02 Queue</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy">
          Or start from a scored lead
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          A hot lead, a warm lead, and a cold lead should receive different actions. That contrast
          is the agentic check.
        </p>
        {featured.length === 0 ? (
          <p className="mt-4 text-sm text-muted">The queue is empty. Send a request first.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {featured.map((lead) => (
              <li
                key={lead.id}
                className="flex flex-col gap-4 rounded-xl border border-line bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-navy">{lead.name}</p>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium tracking-wide uppercase ${bandClassName[lead.band]}`}
                    >
                      {lead.score} · {bandLabel[lead.band]}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {lead.role} · {lead.company}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-foreground">{lead.need}</p>
                </div>
                <StartLeadRunButton leadId={lead.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <section>
        <h2 className="text-2xl font-semibold tracking-tight text-navy">Recent drafts</h2>
        {runs.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No drafts yet.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {runs.map((run) => (
              <li key={run.id}>
                <Link
                  href={`/email/${run.id}`}
                  className="flex flex-col gap-1 rounded-xl border border-line bg-card p-4 transition hover:border-blue"
                >
                  <span className="font-medium text-navy">
                    {run.actionLabel} · {run.audience}
                  </span>
                  <span className="text-sm text-muted">
                    {run.status === "approved" ? "Approved" : "Draft"} ·{" "}
                    {timeFormat.format(new Date(run.createdAt))}
                    {run.source === "brief" && run.brief ? ` · ${run.brief}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
