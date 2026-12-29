"use client";

import Link from "next/link";
import { FormEvent, useId, useState, type ReactNode } from "react";
import { ScoreDetail } from "@/components/score-detail";
import {
  budgetLabel,
  budgetOptions,
  buyingRoleOptions,
  channelOptions,
  companySizeLabel,
  companySizeOptions,
  countryOptions,
  emptyAttribution,
  emptyForm2Draft,
  emptyLeadDraft,
  industryOptions,
  timelineOptions,
  validateForm2Lead,
  validateLead,
  type Form2Draft,
  type Form2Errors,
  type Form2Field,
  type LeadAttribution,
  type LeadDraft,
  type LeadField,
} from "@/lib/lead";
import { submitHubSpotLead, submitLead } from "@/lib/leads";
import type { ScoredLead } from "@/lib/score";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20 aria-invalid:border-danger";

export function LeadForm({
  destination = "queue",
  attribution = emptyAttribution(),
}: {
  destination?: "queue" | "hubspot";
  attribution?: LeadAttribution;
}) {
  const hubspot = destination === "hubspot";
  const [draft, setDraft] = useState<LeadDraft | Form2Draft>(
    hubspot ? emptyForm2Draft(attribution) : emptyLeadDraft(),
  );
  const [errors, setErrors] = useState<Form2Errors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState<ScoredLead | null>(null);
  const formId = useId();
  const form2 = draft as Form2Draft;

  function update(field: LeadField | Form2Field, value: string | boolean) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field as keyof typeof current]) return current;
      const next = { ...current };
      delete next[field as keyof typeof next];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = hubspot ? validateForm2Lead(form2) : validateLead(draft);

    if (!result.ok) {
      setSaveError(null);
      setErrors(result.errors);
      const firstInvalid = Object.keys(result.errors)[0];
      if (firstInvalid) {
        document.getElementById(`${formId}-${firstInvalid}`)?.focus();
      }
      return;
    }

    setPending(true);
    setSaveError(null);
    const saved = hubspot ? await submitHubSpotLead(form2) : await submitLead(draft);
    setPending(false);

    if (!saved.ok) {
      if (saved.errors) setErrors(saved.errors);
      setSaveError(saved.message ?? "Could not save this lead. Try again.");
      return;
    }

    setErrors({});
    setSubmitted(saved.lead);
  }

  if (submitted) {
    return (
      <Receipt
        lead={submitted}
        destination={destination}
        onReset={() => {
          setDraft(hubspot ? emptyForm2Draft(attribution) : emptyLeadDraft());
          setSubmitted(null);
        }}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-line bg-card p-5 sm:p-7"
    >
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight text-navy">Conversation request</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          {hubspot
            ? "A real intake: contact details, buying context, and consent. A valid request is scored and sent to HubSpot."
            : "Seven fields. No account, no attachment. What matters is the problem."}
        </p>
      </div>

      {hubspot ? (
        <>
          <input type="hidden" name="sourcePage" value={form2.sourcePage} />
          <input type="hidden" name="utmSource" value={form2.utmSource} />
          <input type="hidden" name="utmMedium" value={form2.utmMedium} />
          <input type="hidden" name="utmCampaign" value={form2.utmCampaign} />
          <input type="hidden" name="formLanguage" value={form2.formLanguage} />
          <input type="hidden" name="privacyPolicyVersion" value={form2.privacyPolicyVersion} />
          <input type="hidden" name="privacyPolicyUrl" value={form2.privacyPolicyUrl} />
        </>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${formId}-name`} label="Name" error={errors.name}>
          <input
            id={`${formId}-name`}
            name="name"
            autoComplete="name"
            value={draft.name}
            onChange={(event) => update("name", event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${formId}-name-error` : undefined}
            className={controlClassName}
            placeholder="Maya Chen"
          />
        </Field>

        <Field id={`${formId}-email`} label="Work email" error={errors.email}>
          <input
            id={`${formId}-email`}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={draft.email}
            onChange={(event) => update("email", event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? `${formId}-email-error` : undefined}
            className={controlClassName}
            placeholder="maya@northwind.com"
          />
        </Field>

        {hubspot ? (
          <Field id={`${formId}-phone`} label="Phone" error={errors.phone}>
            <input
              id={`${formId}-phone`}
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={form2.phone}
              onChange={(event) => update("phone", event.target.value)}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? `${formId}-phone-error` : undefined}
              className={controlClassName}
              placeholder="+351 910 000 000"
            />
          </Field>
        ) : null}

        <Field id={`${formId}-company`} label="Company" error={errors.company}>
          <input
            id={`${formId}-company`}
            name="company"
            autoComplete="organization"
            value={draft.company}
            onChange={(event) => update("company", event.target.value)}
            aria-invalid={Boolean(errors.company)}
            aria-describedby={errors.company ? `${formId}-company-error` : undefined}
            className={controlClassName}
            placeholder="Northwind"
          />
        </Field>

        <Field id={`${formId}-role`} label="Job title" error={errors.role}>
          <input
            id={`${formId}-role`}
            name="role"
            autoComplete="organization-title"
            value={draft.role}
            onChange={(event) => update("role", event.target.value)}
            aria-invalid={Boolean(errors.role)}
            aria-describedby={errors.role ? `${formId}-role-error` : undefined}
            className={controlClassName}
            placeholder="Head of marketing"
          />
        </Field>

        {hubspot ? (
          <>
            <Field id={`${formId}-country`} label="Country" error={errors.country}>
              <select
                id={`${formId}-country`}
                name="country"
                value={form2.country}
                onChange={(event) => update("country", event.target.value)}
                aria-invalid={Boolean(errors.country)}
                className={controlClassName}
              >
                <option value="">Select</option>
                {countryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field id={`${formId}-website`} label="Company website" error={errors.website} hint="Optional">
              <input
                id={`${formId}-website`}
                name="website"
                autoComplete="url"
                value={form2.website}
                onChange={(event) => update("website", event.target.value)}
                aria-invalid={Boolean(errors.website)}
                className={controlClassName}
                placeholder="northwind.com"
              />
            </Field>

            <Field id={`${formId}-industry`} label="Industry" error={errors.industry}>
              <select
                id={`${formId}-industry`}
                name="industry"
                value={form2.industry}
                onChange={(event) => update("industry", event.target.value)}
                aria-invalid={Boolean(errors.industry)}
                className={controlClassName}
              >
                <option value="">Select</option>
                {industryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </>
        ) : null}

        <Field id={`${formId}-companySize`} label="Company size" error={errors.companySize}>
          <select
            id={`${formId}-companySize`}
            name="companySize"
            value={draft.companySize}
            onChange={(event) => update("companySize", event.target.value)}
            aria-invalid={Boolean(errors.companySize)}
            aria-describedby={errors.companySize ? `${formId}-companySize-error` : undefined}
            className={controlClassName}
          >
            <option value="">Select</option>
            {companySizeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id={`${formId}-budget`} label="Budget" error={errors.budget}>
          <select
            id={`${formId}-budget`}
            name="budget"
            value={draft.budget}
            onChange={(event) => update("budget", event.target.value)}
            aria-invalid={Boolean(errors.budget)}
            aria-describedby={errors.budget ? `${formId}-budget-error` : undefined}
            className={controlClassName}
          >
            <option value="">Select</option>
            {budgetOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        {hubspot ? (
          <>
            <Field id={`${formId}-buyingRole`} label="Role in the purchase" error={errors.buyingRole}>
              <select
                id={`${formId}-buyingRole`}
                name="buyingRole"
                value={form2.buyingRole}
                onChange={(event) => update("buyingRole", event.target.value)}
                aria-invalid={Boolean(errors.buyingRole)}
                className={controlClassName}
              >
                <option value="">Select</option>
                {buyingRoleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field id={`${formId}-timeline`} label="When do you want to start?" error={errors.timeline}>
              <select
                id={`${formId}-timeline`}
                name="timeline"
                value={form2.timeline}
                onChange={(event) => update("timeline", event.target.value)}
                aria-invalid={Boolean(errors.timeline)}
                className={controlClassName}
              >
                <option value="">Select</option>
                {timelineOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              id={`${formId}-preferredChannel`}
              label="Preferred reply"
              error={errors.preferredChannel}
            >
              <select
                id={`${formId}-preferredChannel`}
                name="preferredChannel"
                value={form2.preferredChannel}
                onChange={(event) => update("preferredChannel", event.target.value)}
                aria-invalid={Boolean(errors.preferredChannel)}
                className={controlClassName}
              >
                <option value="">Select</option>
                {channelOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </>
        ) : null}
      </div>

      <div className="mt-4">
        <Field
          id={`${formId}-need`}
          label="What do you need to solve?"
          error={errors.need}
          hint="One sentence is enough: the problem, what you already tried, and what a good result looks like."
        >
          <textarea
            id={`${formId}-need`}
            name="need"
            rows={5}
            value={draft.need}
            onChange={(event) => update("need", event.target.value)}
            aria-invalid={Boolean(errors.need)}
            aria-describedby={errors.need ? `${formId}-need-error` : `${formId}-need-hint`}
            className={`${controlClassName} min-h-32 resize-y`}
            placeholder="Leads come in from the site and from ads, but sales does not know who to call first."
          />
        </Field>
      </div>

      {hubspot ? (
        <div className="mt-5 space-y-3">
          <label className="flex items-start gap-3 text-sm leading-6 text-foreground">
            <input
              id={`${formId}-privacyAccepted`}
              name="privacyAccepted"
              type="checkbox"
              checked={form2.privacyAccepted}
              onChange={(event) => update("privacyAccepted", event.target.checked)}
              aria-invalid={Boolean(errors.privacyAccepted)}
              className="mt-1"
            />
            <span>
              I have read the{" "}
              <Link href="/privacy" className="text-blue hover:text-navy">
                privacy notice
              </Link>{" "}
              and agree that FAS may use this request to reply.
            </span>
          </label>
          {errors.privacyAccepted ? (
            <p id={`${formId}-privacyAccepted-error`} role="alert" className="text-sm text-danger">
              {errors.privacyAccepted}
            </p>
          ) : null}

          <label className="flex items-start gap-3 text-sm leading-6 text-foreground">
            <input
              id={`${formId}-marketingConsent`}
              name="marketingConsent"
              type="checkbox"
              checked={form2.marketingConsent}
              onChange={(event) => update("marketingConsent", event.target.checked)}
              className="mt-1"
            />
            <span>
              I agree to receive marketing emails from FAS. This is optional and separate from the
              request above.
            </span>
          </label>
        </div>
      ) : null}

      {saveError ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {saveError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-lg bg-blue px-4 text-base font-medium text-white transition hover:bg-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:opacity-60"
      >
        {pending ? "Saving…" : "Send request"}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-navy">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm leading-5 text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Receipt({
  lead,
  destination,
  onReset,
}: {
  lead: ScoredLead;
  destination: "queue" | "hubspot";
  onReset: () => void;
}) {
  const rows = [
    ["Name", lead.name],
    ["Email", lead.email],
    ["Company", lead.company],
    ["Title", lead.role],
    ["Size", companySizeLabel(lead.companySize)],
    ["Budget", budgetLabel(lead.budget)],
    ...(lead.phone ? [["Phone", lead.phone] as const] : []),
    ...(lead.country ? [["Country", lead.country] as const] : []),
  ];

  return (
    <section className="rounded-xl border border-line bg-card p-5 sm:p-7">
      <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Request received</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy">
        {lead.name.split(" ")[0]}, noted.
      </h2>
      <p className="mt-3 text-sm leading-6 text-muted">
        {destination === "hubspot"
          ? "Validation passed. The score below is saved, and the contact was sent to HubSpot."
          : "Validation passed. The score below is saved."}
      </p>

      <div className="mt-6">
        <ScoreDetail score={lead} />
      </div>

      <dl className="mt-6 divide-y divide-line border-y border-line">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3 py-3 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 text-sm leading-6 text-foreground">{lead.need}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/queue"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy"
        >
          See the queue
        </Link>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-medium text-navy transition hover:border-navy"
        >
          Send another request
        </button>
      </div>
    </section>
  );
}
