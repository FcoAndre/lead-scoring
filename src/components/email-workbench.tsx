"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { EmailDraft } from "@/lib/email-agent";
import {
  answerEmailRun,
  approveEmailRun,
  reviseEmailRun,
  saveEmailDraft,
  type EmailRun,
} from "@/lib/email-runs";

const fieldClassName =
  "mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm leading-6 outline-none focus-visible:border-blue";

export function EmailWorkbench({ run }: { run: EmailRun }) {
  const router = useRouter();
  const [emails, setEmails] = useState<EmailDraft[]>(run.proposal.emails);
  const [answers, setAnswers] = useState("");
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"answer" | "revise" | "save" | "approve" | null>(null);
  const approved = run.status === "approved";
  const asking = run.proposal.action === "ask";

  function updateEmail(step: number, patch: Partial<EmailDraft>) {
    setEmails((current) => current.map((email) => (email.step === step ? { ...email, ...patch } : email)));
  }

  async function onAnswer() {
    setPending("answer");
    setError(null);
    const result = await answerEmailRun(run.id, answers);
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.refresh();
  }

  async function onRevise() {
    setPending("revise");
    setError(null);
    const result = await reviseEmailRun(run.id, instruction, emails);
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setInstruction("");
    router.refresh();
  }

  async function onSave() {
    setPending("save");
    setError(null);
    const result = await saveEmailDraft(run.id, emails);
    setPending(null);
    if (!result.ok) setError(result.message);
  }

  async function onApprove() {
    setPending("approve");
    setError(null);
    const result = await approveEmailRun(run.id, emails);
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-10 grid gap-6">
      <ol className="grid gap-3 sm:grid-cols-3">
        <li className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">01 Read</p>
          <p className="mt-2 text-sm leading-6">The agent uses the lead or the brief already in the hub.</p>
        </li>
        <li className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">02 Decide</p>
          <p className="mt-2 text-sm leading-6">It chooses reply, nurture, reactivate, or ask first.</p>
        </li>
        <li className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">03 Approve</p>
          <p className="mt-2 text-sm leading-6">A person edits the draft. Nothing is sent from this desk.</p>
        </li>
      </ol>

      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Context read</p>
        <ul className="mt-3 space-y-2 text-sm leading-6">
          {run.proposal.contextUsed.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">
          {run.proposalSource === "model" ? "Model decision" : "Rule decision"}
        </p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy">{run.proposal.actionLabel}</h2>
        <p className="mt-2 text-sm text-muted">
          Confidence {Math.round(run.proposal.confidence * 100)}%. Goal: {run.proposal.goal}
        </p>
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Audience</dt>
            <dd>{run.proposal.audience}</dd>
          </div>
          <div>
            <dt className="text-muted">Tone</dt>
            <dd>{run.proposal.tone}</dd>
          </div>
          <div>
            <dt className="text-muted">CTA</dt>
            <dd>{run.proposal.cta}</dd>
          </div>
        </dl>
        <ul className="mt-5 space-y-2 text-sm leading-6">
          {run.proposal.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Journey plan</p>
        <ol className="mt-4 grid gap-3">
          {run.proposal.journey.map((step, index) => (
            <li key={`${step.label}-${index}`} className="rounded-lg border border-line bg-white p-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">
                {String(index + 1).padStart(2, "0")} {step.kind}
              </p>
              <p className="mt-1 font-medium text-navy">{step.label}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      {asking ? (
        <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Ask first</p>
          <ul className="mt-3 space-y-2 text-sm leading-6">
            {run.proposal.questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
          <label htmlFor="email-answers" className="mt-5 block text-sm font-medium text-navy">
            Your answers
          </label>
          <textarea
            id="email-answers"
            rows={4}
            value={answers}
            onChange={(event) => setAnswers(event.target.value)}
            disabled={approved}
            className={fieldClassName}
          />
          <button
            type="button"
            onClick={onAnswer}
            disabled={approved || pending !== null}
            className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
          >
            {pending === "answer" ? "Reading the answers…" : "Continue with these answers"}
          </button>
        </section>
      ) : (
        <section className="grid gap-4">
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Draft</p>
          {emails.map((email) => (
            <article key={email.step} className="rounded-xl border border-line bg-card p-5 sm:p-6">
              <p className="text-sm text-muted">Email {email.step}</p>
              <label className="mt-3 block text-sm font-medium text-navy" htmlFor={`subject-${email.step}`}>
                Subject
              </label>
              <input
                id={`subject-${email.step}`}
                value={email.subject}
                disabled={approved}
                onChange={(event) => updateEmail(email.step, { subject: event.target.value })}
                className={fieldClassName}
              />
              <label className="mt-3 block text-sm font-medium text-navy" htmlFor={`preview-${email.step}`}>
                Preview
              </label>
              <input
                id={`preview-${email.step}`}
                value={email.preview}
                disabled={approved}
                onChange={(event) => updateEmail(email.step, { preview: event.target.value })}
                className={fieldClassName}
              />
              <label className="mt-3 block text-sm font-medium text-navy" htmlFor={`body-${email.step}`}>
                Body
              </label>
              <textarea
                id={`body-${email.step}`}
                rows={12}
                value={email.body}
                disabled={approved}
                onChange={(event) => updateEmail(email.step, { body: event.target.value })}
                className={fieldClassName}
              />
              <label className="mt-3 block text-sm font-medium text-navy" htmlFor={`cta-${email.step}`}>
                CTA
              </label>
              <input
                id={`cta-${email.step}`}
                value={email.cta}
                disabled={approved}
                onChange={(event) => updateEmail(email.step, { cta: event.target.value })}
                className={fieldClassName}
              />
            </article>
          ))}
        </section>
      )}

      <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Self-review</p>
        <ul className="mt-4 space-y-3">
          {run.proposal.checks.map((check) => (
            <li key={check.label}>
              <p className="text-sm font-medium text-navy">
                {check.passed ? "Passed" : "Needs attention"} · {check.label}
              </p>
              <p className="mt-1 text-sm leading-6 text-muted">{check.note}</p>
            </li>
          ))}
        </ul>
      </section>

      {!asking && !approved ? (
        <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
          <label htmlFor="email-revision" className="text-sm font-medium text-navy">
            Ask for a revision
          </label>
          <input
            id="email-revision"
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            placeholder="Make it shorter"
            className={fieldClassName}
          />
          <button
            type="button"
            onClick={onRevise}
            disabled={pending !== null}
            className="mt-4 inline-flex h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-medium text-navy transition hover:border-navy disabled:opacity-60"
          >
            {pending === "revise" ? "Revising…" : "Revise the draft"}
          </button>
          {run.revisionNote ? (
            <p className="mt-3 text-sm leading-6 text-muted">Last revision: {run.revisionNote}</p>
          ) : null}
        </section>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {!asking && !approved ? (
          <>
            <button
              type="button"
              onClick={onApprove}
              disabled={pending !== null}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
            >
              {pending === "approve" ? "Saving approval…" : "Approve draft"}
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={pending !== null}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-medium text-navy transition hover:border-navy disabled:opacity-60"
            >
              {pending === "save" ? "Saving…" : "Save edits"}
            </button>
          </>
        ) : null}
        {approved ? (
          <p className="text-sm leading-6 text-navy">
            Draft approved. It stays in the hub. Nothing was sent.
          </p>
        ) : null}
        <Link
          href="/email"
          className="inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-medium text-muted hover:text-navy"
        >
          Back to Email
        </Link>
      </div>
    </div>
  );
}
