"use client";

import { FormEvent, useId, useState } from "react";
import type { AnswerErrors, FormDefinition, FormField } from "@/lib/form";
import { validateAnswers } from "@/lib/form";
import { submitForm } from "@/lib/forms";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20 aria-invalid:border-danger";

function emptyAnswers(fields: FormField[]) {
  return Object.fromEntries(
    fields.map((field) => [
      field.id,
      field.type === "checkbox" ? "no" : field.type === "hidden" ? field.value : "",
    ]),
  );
}

export function PublicForm({ form }: { form: FormDefinition }) {
  const formId = useId();
  const [answers, setAnswers] = useState<Record<string, string>>(() => emptyAnswers(form.fields));
  const [errors, setErrors] = useState<AnswerErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function update(id: string, value: string) {
    setAnswers((current) => ({ ...current, [id]: value }));
    setErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const checked = validateAnswers(form.fields, answers);
    if (!checked.ok) {
      setErrors(checked.errors);
      setSaveError(null);
      return;
    }

    setPending(true);
    setSaveError(null);
    const result = await submitForm(form.slug, answers);
    setPending(false);

    if (!result.ok) {
      if (result.errors) setErrors(result.errors);
      setSaveError(result.message ?? "Could not send this form. Try again.");
      return;
    }

    setSubmitted(true);
  }

  if (submitted) {
    return (
      <section className="rounded-xl border border-line bg-card p-5 sm:p-7">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Response received</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-navy">Thank you.</h2>
        <p className="mt-3 text-sm leading-6 text-muted">
          {form.fields.some((field) => field.crmProperty)
            ? "Your answers were saved and sent to HubSpot."
            : "Your answers were saved."}
        </p>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-line bg-card p-5 sm:p-7">
      <div className="grid gap-4">
        {form.fields.map((field) => {
          const id = `${formId}-${field.id}`;
          const error = errors[field.id];

          if (field.type === "hidden") return null;

          if (field.type === "checkbox") {
            return (
              <label key={field.id} className="flex items-start gap-3 text-sm text-navy">
                <input
                  id={id}
                  type="checkbox"
                  checked={answers[field.id] === "yes"}
                  onChange={(event) => update(field.id, event.target.checked ? "yes" : "no")}
                  aria-invalid={Boolean(error)}
                  className="mt-1"
                />
                <span>
                  {field.label}
                  {field.required ? " *" : ""}
                  {error ? (
                    <span role="alert" className="mt-1 block text-sm text-danger">
                      {error}
                    </span>
                  ) : null}
                </span>
              </label>
            );
          }

          return (
            <div key={field.id} className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-medium text-navy">
                {field.label}
                {field.required ? " *" : ""}
              </label>
              {field.type === "textarea" ? (
                <textarea
                  id={id}
                  rows={5}
                  value={answers[field.id] ?? ""}
                  onChange={(event) => update(field.id, event.target.value)}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(error)}
                  className={`${controlClassName} min-h-32 resize-y`}
                />
              ) : field.type === "select" ? (
                <select
                  id={id}
                  value={answers[field.id] ?? ""}
                  onChange={(event) => update(field.id, event.target.value)}
                  aria-invalid={Boolean(error)}
                  className={controlClassName}
                >
                  <option value="">Select</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {field.optionLabels[option] ?? option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={id}
                  type={field.type === "email" ? "email" : field.type === "number" ? "number" : "text"}
                  inputMode={field.type === "phone" ? "tel" : field.type === "number" ? "decimal" : undefined}
                  value={answers[field.id] ?? ""}
                  onChange={(event) => update(field.id, event.target.value)}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(error)}
                  className={controlClassName}
                />
              )}
              {error ? (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {saveError ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {saveError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-lg bg-blue px-4 text-base font-medium text-white transition hover:bg-navy disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
