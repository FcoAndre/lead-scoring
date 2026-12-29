"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ScoreFactors } from "@/components/score-detail";
import {
  decisionLabel,
  decisions,
  defaultNote,
  defaultQuestion,
  fieldsForDecision,
  leadStatusLabel,
  lifecycleLabel,
  type Decision,
  type HandoffDecision,
} from "@/lib/handoff";
import { approveHandoff, returnHandoff, type ReviewPayload } from "@/lib/handoffs";
import { hubSpotContactUrl } from "@/lib/hubspot-links";

export function HandoffReview({ review }: { review: ReviewPayload }) {
  const router = useRouter();
  const [decision, setDecision] = useState<Decision>(review.proposal.decision);
  const [note, setNote] = useState(review.proposal.handoffNote);
  const [question, setQuestion] = useState(review.proposal.firstQuestion);
  const [noteEdited, setNoteEdited] = useState(false);
  const [questionEdited, setQuestionEdited] = useState(false);
  const [reviewerNote, setReviewerNote] = useState("");
  const [pending, setPending] = useState<"approve" | "return" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const fields = fieldsForDecision(decision);
  const proposal: HandoffDecision = {
    ...review.proposal,
    decision,
    ...fields,
    handoffNote: note,
    firstQuestion: question,
  };

  function onDecisionChange(value: Decision) {
    setDecision(value);
    if (!noteEdited) setNote(defaultNote(review.context, value, review.proposal.reasons));
    if (!questionEdited) setQuestion(defaultQuestion(review.context, value));
  }

  async function onApprove() {
    setPending("approve");
    setError(null);
    const result = await approveHandoff({
      key: review.key,
      decision: proposal,
      reviewerNote,
    });
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (result.warning) setWarning(result.warning);
    router.push(decision === "sql" ? "/sales" : "/handoff");
    router.refresh();
  }

  async function onReturn() {
    setPending("return");
    setError(null);
    const result = await returnHandoff(review.key);
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.push("/handoff");
    router.refresh();
  }

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-2">
      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">CRM record</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy">{review.context.name}</h2>
        <p className="mt-2 text-sm text-muted">
          {review.context.role} · {review.context.company}
        </p>
        <dl className="mt-5 grid gap-3 text-sm">
          <div>
            <dt className="text-muted">Email</dt>
            <dd>{review.context.email}</dd>
          </div>
          {review.lead?.phone ? (
            <div>
              <dt className="text-muted">Phone</dt>
              <dd>{review.lead.phone}</dd>
            </div>
          ) : null}
          {typeof review.lead?.marketingConsent === "boolean" ? (
            <div>
              <dt className="text-muted">Marketing consent</dt>
              <dd>{review.lead.marketingConsent ? "Yes" : "No"}</dd>
            </div>
          ) : null}
          {review.lead?.privacyAcceptedAt ? (
            <div>
              <dt className="text-muted">Privacy accepted</dt>
              <dd>{new Date(review.lead.privacyAcceptedAt).toLocaleString("en-GB")}</dd>
            </div>
          ) : null}
          {review.contact?.id ? (
            <div>
              <dt className="text-muted">HubSpot</dt>
              <dd>
                <a
                  href={hubSpotContactUrl(review.contact.id)}
                  className="text-blue hover:text-navy"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open the contact record
                </a>
              </dd>
            </div>
          ) : (
            <div>
              <dt className="text-muted">HubSpot</dt>
              <dd>This lead is still only in the queue. Approval creates or updates the contact.</dd>
            </div>
          )}
          <div>
            <dt className="text-muted">Lifecycle</dt>
            <dd>{review.context.lifecycleStage || "lead"}</dd>
          </div>
          <div>
            <dt className="text-muted">Lead status</dt>
            <dd>{review.context.leadStatus || "Not set"}</dd>
          </div>
          {typeof review.context.score === "number" ? (
            <div>
              <dt className="text-muted">Score</dt>
              <dd>
                {review.context.score}
                {review.context.band ? ` · ${review.context.band}` : ""}
              </dd>
            </div>
          ) : null}
        </dl>
        <p className="mt-5 text-sm leading-6 text-foreground">{review.context.need}</p>
        {review.lead ? (
          <div className="mt-5 border-t border-line pt-5">
            <ScoreFactors score={review.lead} />
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">
          {review.source === "model" ? "Model proposal" : "Rule proposal"}
        </p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy">
          {decisionLabel[decision]}
        </h2>
        <p className="mt-2 text-sm text-muted">
          Confidence {Math.round(review.proposal.confidence * 100)}%. A person still approves the
          HubSpot write.
        </p>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-navy">Decision</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {decisions.map((value) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  decision === value ? "border-blue bg-white" : "border-line bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value={value}
                  checked={decision === value}
                  onChange={() => onDecisionChange(value)}
                />
                {decisionLabel[value]}
              </label>
            ))}
          </div>
        </fieldset>

        <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Lifecycle write</dt>
            <dd>{lifecycleLabel[fields.lifecycleStage]}</dd>
          </div>
          <div>
            <dt className="text-muted">Lead status write</dt>
            <dd>{leadStatusLabel[fields.leadStatus]}</dd>
          </div>
          <div>
            <dt className="text-muted">Deal</dt>
            <dd>{fields.createDeal ? "Create in Appointment Scheduled" : "No deal"}</dd>
          </div>
          <div>
            <dt className="text-muted">SLA</dt>
            <dd>{fields.slaHours > 0 ? `${fields.slaHours} hours` : "None"}</dd>
          </div>
        </dl>

        <ul className="mt-5 space-y-2 text-sm leading-6">
          {review.proposal.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        {review.proposal.risks.length > 0 ? (
          <ul className="mt-3 space-y-2 text-sm leading-6 text-muted">
            {review.proposal.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>
        ) : null}

        <label className="mt-5 block text-sm font-medium text-navy" htmlFor="handoff-note">
          Handoff note
        </label>
        <textarea
          id="handoff-note"
          rows={5}
          value={note}
          onChange={(event) => {
            setNoteEdited(true);
            setNote(event.target.value);
          }}
          className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm leading-6 outline-none focus-visible:border-blue"
        />

        <label className="mt-4 block text-sm font-medium text-navy" htmlFor="first-question">
          First question
        </label>
        <textarea
          id="first-question"
          rows={3}
          value={question}
          onChange={(event) => {
            setQuestionEdited(true);
            setQuestion(event.target.value);
          }}
          className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm leading-6 outline-none focus-visible:border-blue"
        />

        <label className="mt-4 block text-sm font-medium text-navy" htmlFor="reviewer-note">
          Reviewer note
        </label>
        <input
          id="reviewer-note"
          value={reviewerNote}
          onChange={(event) => setReviewerNote(event.target.value)}
          className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm outline-none focus-visible:border-blue"
          placeholder="Optional, saved with the approval"
        />

        {error ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {warning ? <p className="mt-4 text-sm text-warm">{warning}</p> : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onApprove}
            disabled={pending !== null}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
          >
            {pending === "approve" ? "Writing to HubSpot…" : "Approve"}
          </button>
          <button
            type="button"
            onClick={onReturn}
            disabled={pending !== null}
            className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-medium text-navy transition hover:border-navy disabled:opacity-60"
          >
            {pending === "return" ? "Sending back…" : "Send back"}
          </button>
          <Link
            href="/handoff"
            className="inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-medium text-muted hover:text-navy"
          >
            Back to inbox
          </Link>
        </div>
      </section>
    </div>
  );
}
