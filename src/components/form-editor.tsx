"use client";

import Link from "next/link";
import { useState } from "react";
import { CopyLink } from "@/components/copy-link";
import {
  applyCrmField,
  fieldTypes,
  newField,
  publicFormPath,
  slugify,
  type CrmContactField,
  type FieldType,
  type FormDefinition,
  type FormDraft,
  type FormErrors,
  type FormField,
} from "@/lib/form";
import { updateForm } from "@/lib/forms";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20 aria-invalid:border-danger";

export function FormEditor({
  form,
  crmFields,
  crmError,
}: {
  form: FormDefinition;
  crmFields: CrmContactField[];
  crmError: string | null;
}) {
  const [draft, setDraft] = useState<FormDraft>({
    title: form.title,
    slug: form.slug,
    description: form.description,
    fields: form.fields,
  });
  const [savedSlug, setSavedSlug] = useState(form.slug);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function updateField(id: string, patch: Partial<FormField>) {
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field) => (field.id === id ? { ...field, ...patch } : field)),
    }));
    setSaved(false);
  }

  function mapField(id: string, crmProperty: string) {
    const crm = crmFields.find((field) => field.name === crmProperty);
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field) => {
        if (field.id !== id) return field;
        if (!crm) return { ...field, crmProperty: "" };
        const next = applyCrmField(field, crm);
        return {
          ...next,
          label: field.crmProperty || !field.label.trim() || field.label === "New field" ? crm.label : field.label,
        };
      }),
    }));
    setSaved(false);
  }

  function addCrmField(crmProperty: string) {
    const crm = crmFields.find((field) => field.name === crmProperty);
    if (!crm) return;
    update("fields", [...draft.fields, applyCrmField(newField({ required: crm.name === "email" }), crm)]);
  }

  function moveField(id: string, direction: -1 | 1) {
    setDraft((current) => {
      const index = current.fields.findIndex((field) => field.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.fields.length) return current;
      const fields = [...current.fields];
      const [moved] = fields.splice(index, 1);
      fields.splice(nextIndex, 0, moved);
      return { ...current, fields };
    });
    setSaved(false);
  }

  async function handleSave() {
    setPending(true);
    setSaveError(null);
    const result = await updateForm(form.id, {
      ...draft,
      slug: slugify(draft.slug || draft.title),
    });
    setPending(false);

    if (!result.ok) {
      setErrors(result.errors ?? {});
      setSaveError(result.message ?? null);
      return;
    }

    setErrors({});
    setDraft({
      title: result.form.title,
      slug: result.form.slug,
      description: result.form.description,
      fields: result.form.fields,
    });
    setSavedSlug(result.form.slug);
    setSaved(true);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <section className="rounded-xl border border-line bg-card p-5 sm:p-7">
        <div className="grid gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-navy">Title</span>
            <input
              value={draft.title}
              onChange={(event) => update("title", event.target.value)}
              aria-invalid={Boolean(errors.title)}
              className={controlClassName}
            />
            {errors.title ? <span className="text-sm text-danger">{errors.title}</span> : null}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-navy">Public link slug</span>
            <input
              value={draft.slug}
              onChange={(event) => update("slug", event.target.value)}
              aria-invalid={Boolean(errors.slug)}
              className={controlClassName}
            />
            {errors.slug ? <span className="text-sm text-danger">{errors.slug}</span> : null}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-navy">Description</span>
            <textarea
              rows={3}
              value={draft.description}
              onChange={(event) => update("description", event.target.value)}
              aria-invalid={Boolean(errors.description)}
              className={`${controlClassName} min-h-24 resize-y`}
            />
            {errors.description ? (
              <span className="text-sm text-danger">{errors.description}</span>
            ) : null}
          </label>
        </div>

        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-navy">Fields</h2>
            <div className="flex flex-wrap gap-2">
              {crmFields.length > 0 ? (
                <select
                  defaultValue=""
                  onChange={(event) => {
                    addCrmField(event.target.value);
                    event.target.value = "";
                  }}
                  className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-navy"
                >
                  <option value="">Add HubSpot field</option>
                  {crmFields
                    .filter((crm) => !draft.fields.some((field) => field.crmProperty === crm.name))
                    .map((crm) => (
                      <option key={crm.name} value={crm.name}>
                        {crm.label}
                      </option>
                    ))}
                </select>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  update("fields", [...draft.fields, newField({ label: "New field", required: false })])
                }
                className="inline-flex h-10 items-center justify-center rounded-lg border border-line bg-white px-3 text-sm font-medium text-navy transition hover:border-navy"
              >
                Add field
              </button>
            </div>
          </div>
          {crmError ? <p className="mt-2 text-sm text-danger">{crmError}</p> : null}
          {crmFields.length > 0 ? (
            <p className="mt-2 text-sm leading-6 text-muted">
              {crmFields.length} HubSpot contact fields are available. Map Email if this form should
              sync.
            </p>
          ) : null}
          {errors.fields ? <p className="mt-2 text-sm text-danger">{errors.fields}</p> : null}

          <ol className="mt-4 space-y-4">
            {draft.fields.map((field, index) => (
              <li key={field.id} className="rounded-xl border border-line bg-white p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-navy">Label</span>
                    <input
                      value={field.label}
                      onChange={(event) => updateField(field.id, { label: event.target.value })}
                      aria-invalid={Boolean(errors.fieldErrors?.[field.id])}
                      className={controlClassName}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-navy">HubSpot field</span>
                    <select
                      value={field.crmProperty}
                      onChange={(event) => mapField(field.id, event.target.value)}
                      className={controlClassName}
                    >
                      <option value="">Do not sync</option>
                      {field.crmProperty && !crmFields.some((crm) => crm.name === field.crmProperty) ? (
                        <option value={field.crmProperty}>{field.crmProperty}</option>
                      ) : null}
                      {crmFields.map((crm) => (
                        <option
                          key={crm.name}
                          value={crm.name}
                          disabled={
                            crm.name !== field.crmProperty &&
                            draft.fields.some((item) => item.crmProperty === crm.name)
                          }
                        >
                          {crm.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-sm font-medium text-navy">Type</span>
                    <select
                      value={field.type}
                      onChange={(event) =>
                        updateField(field.id, {
                          type: event.target.value as FieldType,
                          options:
                            event.target.value === "select" && field.options.length === 0
                              ? ["Option 1", "Option 2"]
                              : field.options,
                        })
                      }
                      className={controlClassName}
                    >
                      {fieldTypes.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {field.type !== "checkbox" ? (
                  <label className="mt-3 flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-navy">Placeholder</span>
                    <input
                      value={field.placeholder}
                      onChange={(event) => updateField(field.id, { placeholder: event.target.value })}
                      className={controlClassName}
                    />
                  </label>
                ) : null}

                {field.type === "select" ? (
                  <label className="mt-3 flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-navy">Options, one per line</span>
                    <textarea
                      rows={4}
                      value={field.options.join("\n")}
                      onChange={(event) =>
                        updateField(field.id, { options: event.target.value.split("\n") })
                      }
                      className={`${controlClassName} min-h-24 resize-y`}
                    />
                  </label>
                ) : null}

                {errors.fieldErrors?.[field.id] ? (
                  <p className="mt-2 text-sm text-danger">{errors.fieldErrors[field.id]}</p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-navy">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) => updateField(field.id, { required: event.target.checked })}
                    />
                    Required
                  </label>
                  <button
                    type="button"
                    onClick={() => moveField(field.id, -1)}
                    disabled={index === 0}
                    className="text-sm text-muted hover:text-navy disabled:opacity-40"
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    onClick={() => moveField(field.id, 1)}
                    disabled={index === draft.fields.length - 1}
                    className="text-sm text-muted hover:text-navy disabled:opacity-40"
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      update(
                        "fields",
                        draft.fields.filter((item) => item.id !== field.id),
                      )
                    }
                    className="text-sm text-danger"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {saveError ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {saveError}
          </p>
        ) : null}
        {saved ? <p className="mt-4 text-sm text-navy">Form saved. The public link is ready.</p> : null}

        <button
          type="button"
          onClick={handleSave}
          disabled={pending}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-lg bg-blue px-4 text-base font-medium text-white transition hover:bg-navy disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save form"}
        </button>
      </section>

      <aside className="space-y-4">
        <section className="rounded-xl border border-line bg-card p-5 sm:p-6">
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Public link</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy">Share this form</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Anyone with this link can open the form and send a response. Save first if you changed the
            slug.
          </p>
          <div className="mt-4">
            <CopyLink path={publicFormPath(savedSlug)} />
          </div>
          <Link
            href={publicFormPath(savedSlug)}
            className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy"
          >
            Open public form
          </Link>
        </section>
      </aside>
    </div>
  );
}
