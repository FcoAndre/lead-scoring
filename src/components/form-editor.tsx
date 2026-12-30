"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CopyLink } from "@/components/copy-link";
import {
  applyCrmField,
  fieldTypes,
  formStepPath,
  isPlaceholderTitle,
  newField,
  publicFormPath,
  slugify,
  validateFormDetails,
  validateFormDraft,
  type CrmContactField,
  type FieldType,
  type FormDefinition,
  type FormDraft,
  type FormErrors,
  type FormField,
  type FormStep,
} from "@/lib/form";
import { updateForm, updateFormDetails } from "@/lib/forms";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20 aria-invalid:border-danger";

const fieldControlClassName =
  "w-full rounded-lg border border-line-strong bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20 aria-invalid:border-danger";

const steps: { id: FormStep; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "fields", label: "Fields" },
  { id: "publish", label: "Publish" },
];

export function FormEditor({
  form,
  crmFields,
  crmError,
  initialStep,
}: {
  form: FormDefinition;
  crmFields: CrmContactField[];
  crmError: string | null;
  initialStep: FormStep;
}) {
  const router = useRouter();
  const [step, setStep] = useState<FormStep>(initialStep);
  const [draft, setDraft] = useState<FormDraft>({
    title: form.title,
    slug: form.slug,
    description: form.description,
    fields: form.fields,
    published: form.published,
  });
  const [savedSlug, setSavedSlug] = useState(form.slug);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [publishNotice, setPublishNotice] = useState<"published" | "unpublished" | "saved" | null>(null);

  function markDirty() {
    setSaved(false);
    setPublishNotice(null);
  }

  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    markDirty();
  }

  function updateField(id: string, patch: Partial<FormField>) {
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field) => (field.id === id ? { ...field, ...patch } : field)),
    }));
    markDirty();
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
    markDirty();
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
    markDirty();
  }

  function reorderField(targetId: string) {
    if (!dragId || dragId === targetId) return;
    setDraft((current) => {
      const from = current.fields.findIndex((field) => field.id === dragId);
      const to = current.fields.findIndex((field) => field.id === targetId);
      if (from < 0 || to < 0) return current;
      const fields = [...current.fields];
      const [moved] = fields.splice(from, 1);
      fields.splice(to, 0, moved);
      return { ...current, fields };
    });
    markDirty();
  }

  function goTo(next: FormStep) {
    setStep(next);
    router.replace(formStepPath(form.id, next));
  }

  async function saveDraft(published = draft.published) {
    setPending(true);
    setSaveError(null);
    const result = await updateForm(form.id, {
      ...draft,
      published,
      slug: slugify(draft.slug || draft.title),
    });
    setPending(false);

    if (!result.ok) {
      setErrors(result.errors ?? {});
      setSaveError(result.message ?? null);
      return null;
    }

    setErrors({});
    setDraft({
      title: result.form.title,
      slug: result.form.slug,
      description: result.form.description,
      fields: result.form.fields,
      published: result.form.published,
    });
    setSavedSlug(result.form.slug);
    setSaved(true);
    if (published !== draft.published) {
      setPublishNotice(published ? "published" : "unpublished");
    } else if (published) {
      setPublishNotice("saved");
    }
    router.refresh();
    return result.form;
  }

  async function handleDetailsNext() {
    const checked = validateFormDetails(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      setSaveError(null);
      return;
    }

    setPending(true);
    setSaveError(null);
    const result = await updateFormDetails(form.id, {
      title: draft.title,
      slug: slugify(draft.slug || draft.title),
      description: draft.description,
    });
    setPending(false);

    if (!result.ok) {
      setErrors(result.errors ?? {});
      setSaveError(result.message ?? null);
      return;
    }

    setErrors({});
    setDraft((current) => ({
      ...current,
      title: result.form.title,
      slug: result.form.slug,
      description: result.form.description,
      published: result.form.published,
    }));
    setSavedSlug(result.form.slug);
    setSaved(true);
    goTo("fields");
  }

  async function handleFieldsNext() {
    const checked = validateFormDraft(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      setSaveError(null);
      return;
    }

    const savedForm = await saveDraft();
    if (savedForm) goTo("publish");
  }

  async function handlePublish() {
    const checked = validateFormDraft(draft);
    if (!checked.ok) {
      setErrors(checked.errors);
      setSaveError(null);
      return;
    }

    await saveDraft(true);
  }

  async function handleUnpublish() {
    await saveDraft(false);
  }

  return (
    <section className="rounded-xl border border-line bg-card p-5 sm:p-7">
        <ol className="mb-8 grid grid-cols-3 gap-2">
          {steps.map((item, index) => {
            const active = item.id === step;
            return (
              <li key={item.id}>
                <p
                  className={`rounded-lg px-3 py-2 text-center text-sm font-medium ${
                    active ? "bg-blue text-white" : "bg-white text-muted"
                  }`}
                >
                  {index + 1}. {item.label}
                </p>
              </li>
            );
          })}
        </ol>

        {step === "details" ? (
          <div className="grid gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-navy">Title</span>
              <input
                value={draft.title}
                onChange={(event) => update("title", event.target.value)}
                placeholder="Leave blank to name it when you publish"
                aria-invalid={Boolean(errors.title)}
                className={controlClassName}
              />
              {errors.title ? <span className="text-sm text-danger">{errors.title}</span> : null}
              {isPlaceholderTitle(draft.title) ? (
                <span className="text-sm text-muted">
                  If you leave this blank, the form is named Form and the publish date and time.
                </span>
              ) : null}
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
        ) : null}

        {step === "fields" ? (
          <div>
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
                    className="h-10 rounded-lg border border-line-strong bg-white px-3 text-sm text-navy"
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
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-line-strong bg-white px-3 text-sm font-medium text-navy transition hover:border-navy"
                >
                  Add field
                </button>
                <button
                  type="button"
                  onClick={() =>
                    update("fields", [
                      ...draft.fields,
                      newField({ label: "Hidden field", type: "hidden", required: false }),
                    ])
                  }
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-line-strong bg-white px-3 text-sm font-medium text-navy transition hover:border-navy"
                >
                  Add hidden field
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted">
              Choose the fields for this form, then drag a field to change its order. Use Add hidden
              field for a value that is saved with every response and not shown to the visitor. You can
              also set Type to Hidden on an existing field.
            </p>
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
                <li
                  key={field.id}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    reorderField(field.id);
                    setDragId(null);
                  }}
                  className={`rounded-xl border-2 bg-white p-4 ${
                    dragId === field.id ? "border-blue" : "border-line-strong"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-navy">Field {index + 1}</p>
                    <button
                      type="button"
                      draggable
                      onDragStart={() => setDragId(field.id)}
                      onDragEnd={() => setDragId(null)}
                      className="cursor-grab rounded-lg border border-line-strong bg-card px-3 py-1.5 text-sm text-navy active:cursor-grabbing"
                      aria-label={`Drag field ${index + 1} to reorder`}
                    >
                      Drag to reorder
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-navy">Label</span>
                      <input
                        value={field.label}
                        onChange={(event) => updateField(field.id, { label: event.target.value })}
                        aria-invalid={Boolean(errors.fieldErrors?.[field.id])}
                        className={fieldControlClassName}
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-navy">HubSpot field</span>
                      <select
                        value={field.crmProperty}
                        onChange={(event) => mapField(field.id, event.target.value)}
                        className={fieldControlClassName}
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
                        onChange={(event) => {
                          const type = event.target.value as FieldType;
                          updateField(field.id, {
                            type,
                            required: type === "hidden" ? false : field.required,
                            options:
                              type === "select" && field.options.length === 0
                                ? ["Option 1", "Option 2"]
                                : field.options,
                          });
                        }}
                        className={fieldControlClassName}
                      >
                        {fieldTypes.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {field.type === "hidden" ? (
                    <label className="mt-3 flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-navy">Value</span>
                      <input
                        value={field.value}
                        onChange={(event) => updateField(field.id, { value: event.target.value })}
                        placeholder="Sent with every response"
                        aria-invalid={Boolean(errors.fieldErrors?.[field.id])}
                        className={fieldControlClassName}
                      />
                      <span className="text-sm text-muted">
                        Visitors do not see this field. The value is saved with each response.
                      </span>
                    </label>
                  ) : field.type !== "checkbox" ? (
                    <label className="mt-3 flex flex-col gap-1.5">
                      <span className="text-sm font-medium text-navy">Placeholder</span>
                      <input
                        value={field.placeholder}
                        onChange={(event) => updateField(field.id, { placeholder: event.target.value })}
                        className={fieldControlClassName}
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
                        className={`${fieldControlClassName} min-h-24 resize-y`}
                      />
                    </label>
                  ) : null}

                  {errors.fieldErrors?.[field.id] ? (
                    <p className="mt-2 text-sm text-danger">{errors.fieldErrors[field.id]}</p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {field.type !== "hidden" ? (
                      <label className="flex items-center gap-2 text-sm text-navy">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(event) => updateField(field.id, { required: event.target.checked })}
                        />
                        Required
                      </label>
                    ) : (
                      <p className="text-sm text-muted">Hidden</p>
                    )}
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
        ) : null}

        {step === "publish" ? (
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-navy">Publish when you are ready</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {draft.published
                ? "This form is live. Save if you changed the details or fields."
                : "Review the details and field order. The form stays private until you publish it."}
            </p>
            <dl className="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
              <div className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted">Title</dt>
                <dd className="text-navy">
                  {isPlaceholderTitle(draft.title)
                    ? "Named from the publish date and time"
                    : draft.title}
                </dd>
              </div>
              <div className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted">Public link</dt>
                <dd className="text-navy">{publicFormPath(slugify(draft.slug || draft.title))}</dd>
              </div>
              <div className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted">Fields</dt>
                <dd className="text-navy">
                  {draft.fields.map((field) => field.label || "Untitled field").join(", ")}
                </dd>
              </div>
              <div className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted">Status</dt>
                <dd className="text-navy">{draft.published ? "Published" : "Draft"}</dd>
              </div>
            </dl>
          </div>
        ) : null}

        {saveError ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {saveError}
          </p>
        ) : null}
        {saved && step !== "publish" ? (
          <p className="mt-4 text-sm text-navy">Saved.</p>
        ) : null}
        {step === "publish" && publishNotice === "published" ? (
          <p className="mt-4 text-sm text-navy">Form published. The public link is ready.</p>
        ) : null}
        {step === "publish" && publishNotice === "saved" ? (
          <p className="mt-4 text-sm text-navy">Saved.</p>
        ) : null}
        {step === "publish" && publishNotice === "unpublished" ? (
          <p className="mt-4 text-sm text-navy">Form unpublished. The public link is closed.</p>
        ) : null}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {step !== "details" ? (
            <button
              type="button"
              onClick={async () => {
                if (step === "fields") {
                  const savedForm = await saveDraft();
                  if (!savedForm) return;
                }
                goTo(step === "publish" ? "fields" : "details");
              }}
              className="inline-flex h-12 items-center justify-center rounded-lg border border-line bg-white px-4 text-base font-medium text-navy transition hover:border-navy"
            >
              Back
            </button>
          ) : null}
          {step === "details" ? (
            <button
              type="button"
              onClick={handleDetailsNext}
              disabled={pending}
              className="inline-flex h-12 flex-1 items-center justify-center rounded-lg bg-blue px-4 text-base font-medium text-white transition hover:bg-navy disabled:opacity-60"
            >
              {pending ? "Saving…" : "Next"}
            </button>
          ) : null}
          {step === "fields" ? (
            <button
              type="button"
              onClick={handleFieldsNext}
              disabled={pending}
              className="inline-flex h-12 flex-1 items-center justify-center rounded-lg bg-blue px-4 text-base font-medium text-white transition hover:bg-navy disabled:opacity-60"
            >
              {pending ? "Saving…" : "Next"}
            </button>
          ) : null}
          {step === "publish" ? (
            <button
              type="button"
              onClick={handlePublish}
              disabled={pending}
              className="inline-flex h-12 flex-1 items-center justify-center rounded-lg bg-blue px-4 text-base font-medium text-white transition hover:bg-navy disabled:opacity-60"
            >
              {pending
                ? draft.published
                  ? "Saving…"
                  : "Publishing…"
                : draft.published
                  ? publishNotice === "saved"
                    ? "Saved"
                    : "Save published form"
                  : "Publish form"}
            </button>
          ) : null}
        </div>
        {step === "publish" && draft.published ? (
          <button
            type="button"
            onClick={handleUnpublish}
            disabled={pending}
            className="mt-3 text-sm text-muted hover:text-navy disabled:opacity-60"
          >
            Unpublish form
          </button>
        ) : null}

        {step === "publish" && draft.published ? (
          <div className="mt-8 rounded-xl border border-line bg-white p-5">
            <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Public link</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-navy">Share this form</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Anyone with this link can open the form and send a response.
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
          </div>
        ) : null}
    </section>
  );
}
