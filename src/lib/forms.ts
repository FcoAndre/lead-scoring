"use server";

import { revalidatePath } from "next/cache";
import {
  defaultFormDraft,
  formNeedsHubSpotSync,
  hubSpotPropertiesFromAnswers,
  parseFields,
  publicFormPath,
  slugify,
  validateAnswers,
  validateFormDetails,
  validateFormDraft,
  withPublishedName,
  type AnswerErrors,
  type FormDefinition,
  type FormDraft,
  type FormErrors,
  type FormSubmission,
} from "@/lib/form";
import { assertModule } from "@/lib/access";
import { upsertHubSpotProperties } from "@/lib/hubspot";
import { createPublicSupabase } from "@/lib/supabase";
import { createSessionSupabase } from "@/lib/supabase/server";

type FormRow = {
  id: string;
  created_at: string;
  updated_at: string;
  slug: string;
  title: string;
  description: string;
  fields: unknown;
  published: boolean;
};

const formColumns = "id, created_at, updated_at, slug, title, description, fields, published";

type SubmissionRow = {
  id: string;
  created_at: string;
  answers: unknown;
};

export type FormSaveResult =
  | { ok: true; form: FormDefinition }
  | { ok: false; errors?: FormErrors; message?: string };

export type FormSubmitResult =
  | { ok: true }
  | { ok: false; errors?: AnswerErrors; message?: string };

function toForm(row: FormRow): FormDefinition {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    slug: row.slug,
    title: row.title,
    description: row.description,
    fields: parseFields(row.fields),
    published: Boolean(row.published),
  };
}

function toSubmission(row: SubmissionRow): FormSubmission {
  const answers =
    row.answers && typeof row.answers === "object" && !Array.isArray(row.answers)
      ? Object.fromEntries(
          Object.entries(row.answers as Record<string, unknown>).map(([key, value]) => [
            key,
            typeof value === "string" ? value : String(value ?? ""),
          ]),
        )
      : {};

  return {
    id: row.id,
    createdAt: row.created_at,
    answers,
  };
}

function revalidateForm(form: FormDefinition) {
  revalidatePath("/formbuilder");
  revalidatePath(`/formbuilder/${form.id}`);
  revalidatePath(publicFormPath(form.slug));
}

async function uniqueSlug(base: string, ignoreId?: string) {
  const supabase = await createSessionSupabase();
  const root = slugify(base) || "untitled-form";
  let slug = root;
  let suffix = 2;

  while (true) {
    const query = supabase.from("forms").select("id").eq("slug", slug).maybeSingle();
    const { data, error } = await query;
    if (error) return { ok: false as const, message: "Could not check that public link." };
    if (!data || data.id === ignoreId) return { ok: true as const, slug };
    slug = `${root}-${suffix}`;
    suffix += 1;
  }
}

export async function listForms(): Promise<
  { ok: true; forms: FormDefinition[] } | { ok: false; message: string }
> {
  const access = await assertModule("formbuilder");
  if (!access.ok) return access;

  try {
    const supabase = await createSessionSupabase();
    const { data, error } = await supabase
      .from("forms")
      .select(formColumns)
      .order("updated_at", { ascending: false });

    if (error || !data) {
      return { ok: false, message: "Could not load the forms." };
    }

    return { ok: true, forms: (data as FormRow[]).map(toForm) };
  } catch {
    return { ok: false, message: "Could not load the forms." };
  }
}

export async function getForm(
  id: string,
): Promise<{ ok: true; form: FormDefinition } | { ok: false; message: string }> {
  const access = await assertModule("formbuilder");
  if (!access.ok) return access;

  try {
    const supabase = await createSessionSupabase();
    const { data, error } = await supabase
      .from("forms")
      .select(formColumns)
      .eq("id", id)
      .maybeSingle();

    if (error) return { ok: false, message: "Could not load this form." };
    if (!data) return { ok: false, message: "This form was not found." };
    return { ok: true, form: toForm(data as FormRow) };
  } catch {
    return { ok: false, message: "Could not load this form." };
  }
}

export async function getFormBySlug(
  slug: string,
): Promise<{ ok: true; form: FormDefinition } | { ok: false; message: string }> {
  try {
    const supabase = createPublicSupabase();
    const { data, error } = await supabase
      .from("forms")
      .select(formColumns)
      .eq("slug", slug)
      .eq("published", true)
      .maybeSingle();

    if (error) return { ok: false, message: "Could not load this form." };
    if (!data) return { ok: false, message: "This form was not found." };
    return { ok: true, form: toForm(data as FormRow) };
  } catch {
    return { ok: false, message: "Could not load this form." };
  }
}

export async function listSubmissions(
  formId: string,
): Promise<{ ok: true; submissions: FormSubmission[] } | { ok: false; message: string }> {
  const access = await assertModule("formbuilder");
  if (!access.ok) return access;

  try {
    const supabase = await createSessionSupabase();
    const { data, error } = await supabase
      .from("form_submissions")
      .select("id, created_at, answers")
      .eq("form_id", formId)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return { ok: false, message: "Could not load submissions." };
    }

    return { ok: true, submissions: (data as SubmissionRow[]).map(toSubmission) };
  } catch {
    return { ok: false, message: "Could not load submissions." };
  }
}

export async function createForm(): Promise<FormSaveResult> {
  const access = await assertModule("formbuilder");
  if (!access.ok) return access;

  const draft = defaultFormDraft();
  const checked = validateFormDraft(draft);
  if (!checked.ok) return checked;

  const slug = await uniqueSlug(checked.form.slug);
  if (!slug.ok) return slug;

  try {
    const supabase = await createSessionSupabase();
    const { data, error } = await supabase
      .from("forms")
      .insert({
        title: checked.form.title,
        slug: slug.slug,
        description: checked.form.description,
        fields: checked.form.fields,
        published: false,
      })
      .select(formColumns)
      .single();

    if (error || !data) {
      return { ok: false, message: "Could not create this form. Try again." };
    }

    const form = toForm(data as FormRow);
    revalidateForm(form);
    return { ok: true, form };
  } catch {
    return { ok: false, message: "Could not create this form. Try again." };
  }
}

export async function updateFormDetails(
  id: string,
  draft: Pick<FormDraft, "title" | "slug" | "description">,
): Promise<FormSaveResult> {
  const access = await assertModule("formbuilder");
  if (!access.ok) return access;

  const checked = validateFormDetails(draft);
  if (!checked.ok) return checked;

  const slug = await uniqueSlug(checked.details.slug, id);
  if (!slug.ok) return slug;

  try {
    const supabase = await createSessionSupabase();
    const { data, error } = await supabase
      .from("forms")
      .update({
        title: checked.details.title,
        slug: slug.slug,
        description: checked.details.description,
      })
      .eq("id", id)
      .select(formColumns)
      .single();

    if (error || !data) {
      return { ok: false, message: "Could not save this form. Try again." };
    }

    const form = toForm(data as FormRow);
    revalidateForm(form);
    return { ok: true, form };
  } catch {
    return { ok: false, message: "Could not save this form. Try again." };
  }
}

export async function updateForm(id: string, draft: FormDraft): Promise<FormSaveResult> {
  const access = await assertModule("formbuilder");
  if (!access.ok) return access;

  const checked = validateFormDraft(withPublishedName(draft));
  if (!checked.ok) return checked;

  const slug = await uniqueSlug(checked.form.slug, id);
  if (!slug.ok) return slug;

  try {
    const supabase = await createSessionSupabase();
    const { data, error } = await supabase
      .from("forms")
      .update({
        title: checked.form.title,
        slug: slug.slug,
        description: checked.form.description,
        fields: checked.form.fields,
        published: checked.form.published,
      })
      .eq("id", id)
      .select(formColumns)
      .single();

    if (error || !data) {
      return { ok: false, message: "Could not save this form. Try again." };
    }

    const form = toForm(data as FormRow);
    revalidateForm(form);
    return { ok: true, form };
  } catch {
    return { ok: false, message: "Could not save this form. Try again." };
  }
}

export async function submitForm(
  slug: string,
  answers: Record<string, string>,
): Promise<FormSubmitResult> {
  const loaded = await getFormBySlug(slug);
  if (!loaded.ok) return { ok: false, message: loaded.message };

  const submitted = { ...answers };
  for (const field of loaded.form.fields) {
    if (field.type === "hidden") submitted[field.id] = field.value;
  }

  const checked = validateAnswers(loaded.form.fields, submitted);
  if (!checked.ok) return checked;

  if (formNeedsHubSpotSync(loaded.form.fields)) {
    const mapped = hubSpotPropertiesFromAnswers(loaded.form.fields, checked.answers);
    if (!mapped.email) {
      return { ok: false, message: "This form needs an email field before it can sync to HubSpot." };
    }

    const pushed = await upsertHubSpotProperties(mapped.email, mapped.properties);
    if (!pushed.ok) return pushed;
  }

  try {
    const supabase = createPublicSupabase();
    const { error } = await supabase.from("form_submissions").insert({
      form_id: loaded.form.id,
      answers: checked.answers,
    });

    if (error) {
      return { ok: false, message: "Could not send this form. Try again." };
    }

    revalidatePath(`/formbuilder/${loaded.form.id}`);
    return { ok: true };
  } catch {
    return { ok: false, message: "Could not send this form. Try again." };
  }
}
