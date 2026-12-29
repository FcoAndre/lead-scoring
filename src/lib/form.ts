export const fieldTypes = [
  { value: "text", label: "Short text" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "number", label: "Number" },
  { value: "textarea", label: "Long text" },
  { value: "select", label: "Dropdown" },
  { value: "checkbox", label: "Checkbox" },
  { value: "hidden", label: "Hidden" },
] as const;

export const untitledFormTitle = "Untitled form";
export const untitledFormSlug = "untitled-form";

export type FieldType = (typeof fieldTypes)[number]["value"];

export type FormField = {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder: string;
  value: string;
  options: string[];
  optionLabels: Record<string, string>;
  crmProperty: string;
};

export type CrmContactField = {
  name: string;
  label: string;
  type: string;
  fieldType: string;
  options: { label: string; value: string }[];
};

export const formSteps = ["details", "fields", "publish"] as const;

export type FormStep = (typeof formSteps)[number];

export type FormDraft = {
  title: string;
  slug: string;
  description: string;
  fields: FormField[];
  published: boolean;
};

export type FormDefinition = FormDraft & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type FormSubmission = {
  id: string;
  createdAt: string;
  answers: Record<string, string>;
};

export type FormErrors = {
  title?: string;
  slug?: string;
  description?: string;
  fields?: string;
  fieldErrors?: Record<string, string>;
};

export type AnswerErrors = Record<string, string>;

const fieldTypeValues = new Set<string>(fieldTypes.map((item) => item.value));
const reservedSlugs = new Set([
  "form",
  "form2",
  "formbuilder",
  "forms",
  "handoff",
  "painel",
  "privacy",
  "queue",
  "sales",
]);

export function fieldTypeLabel(type: FieldType) {
  return fieldTypes.find((item) => item.value === type)?.label ?? type;
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function publicFormPath(slug: string) {
  return `/forms/${slug}`;
}

export function parseFormStep(value: string | string[] | undefined): FormStep {
  return value === "fields" || value === "publish" ? value : "details";
}

export function formStepPath(id: string, step: FormStep) {
  return step === "details" ? `/formbuilder/${id}` : `/formbuilder/${id}?step=${step}`;
}

export function newField(partial?: Partial<FormField>): FormField {
  return {
    id: partial?.id ?? crypto.randomUUID(),
    label: partial?.label ?? "",
    type: partial?.type ?? "text",
    required: partial?.required ?? false,
    placeholder: partial?.placeholder ?? "",
    value: partial?.value ?? "",
    options: partial?.options ?? [],
    optionLabels: partial?.optionLabels ?? {},
    crmProperty: partial?.crmProperty ?? "",
  };
}

export function isPlaceholderTitle(title: string) {
  const trimmed = title.trim();
  return trimmed.length === 0 || trimmed.toLowerCase() === untitledFormTitle.toLowerCase();
}

export function isPlaceholderSlug(slug: string) {
  const normalized = slugify(slug);
  return !normalized || normalized === untitledFormSlug || /^untitled-form-\d+$/.test(normalized);
}

export function generatedFormTitle(date = new Date()) {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return `Form ${formatted}`;
}

export function withPublishedName(draft: FormDraft, date = new Date()): FormDraft {
  if (!draft.published || !isPlaceholderTitle(draft.title)) return draft;

  const title = generatedFormTitle(date);
  return {
    ...draft,
    title,
    slug: isPlaceholderSlug(draft.slug) ? slugify(title) : draft.slug,
  };
}

export function fieldTypeFromCrm(field: CrmContactField): FieldType {
  if (field.name === "email" || field.name === "work_email") return "email";
  if (field.fieldType === "phonenumber" || field.name === "phone" || field.name === "mobilephone" || field.name === "fax") {
    return "phone";
  }
  if (field.fieldType === "textarea" || field.name === "message" || field.name === "address") return "textarea";
  if (field.type === "number" || field.fieldType === "number") return "number";
  if (field.fieldType === "booleancheckbox" || field.type === "bool") return "checkbox";
  if (field.type === "enumeration" || field.options.length > 0) return "select";
  return "text";
}

export function applyCrmField(field: FormField, crm: CrmContactField | undefined): FormField {
  if (!crm) {
    return { ...field, crmProperty: "", optionLabels: field.type === "select" ? field.optionLabels : {} };
  }

  if (field.type === "hidden") {
    return {
      ...field,
      crmProperty: crm.name,
      label: field.label.trim() ? field.label : crm.label,
    };
  }

  const type = fieldTypeFromCrm(crm);
  const options = type === "select" ? crm.options.map((option) => option.value) : [];
  const optionLabels =
    type === "select"
      ? Object.fromEntries(crm.options.map((option) => [option.value, option.label]))
      : {};

  return {
    ...field,
    crmProperty: crm.name,
    label: field.label.trim() ? field.label : crm.label,
    type,
    options,
    optionLabels,
    placeholder: field.placeholder,
  };
}

export function defaultFormDraft(): FormDraft {
  return {
    title: untitledFormTitle,
    slug: untitledFormSlug,
    description: "",
    published: false,
    fields: [
      newField({
        label: "First name",
        type: "text",
        required: true,
        placeholder: "Maya",
        crmProperty: "firstname",
      }),
      newField({
        label: "Last name",
        type: "text",
        required: true,
        placeholder: "Chen",
        crmProperty: "lastname",
      }),
      newField({
        label: "Email",
        type: "email",
        required: true,
        placeholder: "maya@northwind.com",
        crmProperty: "email",
      }),
    ],
  };
}

function isFieldType(value: string): value is FieldType {
  return fieldTypeValues.has(value);
}

export function parseFields(value: unknown): FormField[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const field = item as Partial<FormField>;
    if (typeof field.id !== "string" || typeof field.label !== "string") return [];
    if (typeof field.type !== "string" || !isFieldType(field.type)) return [];

    const options = Array.isArray(field.options)
      ? field.options.filter((option): option is string => typeof option === "string")
      : [];
    const optionLabels =
      field.optionLabels && typeof field.optionLabels === "object" && !Array.isArray(field.optionLabels)
        ? Object.fromEntries(
            Object.entries(field.optionLabels).flatMap(([key, value]) =>
              typeof value === "string" ? [[key, value]] : [],
            ),
          )
        : {};

    return [
      {
        id: field.id,
        label: field.label,
        type: field.type,
        required: Boolean(field.required),
        placeholder: typeof field.placeholder === "string" ? field.placeholder : "",
        value: typeof field.value === "string" ? field.value : "",
        options,
        optionLabels,
        crmProperty: typeof field.crmProperty === "string" ? field.crmProperty : "",
      },
    ];
  });
}

export function validateFormDetails(
  draft: Pick<FormDraft, "title" | "slug" | "description">,
): { ok: true; details: Pick<FormDraft, "title" | "slug" | "description"> } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const rawTitle = draft.title.trim();
  const title = isPlaceholderTitle(rawTitle) ? untitledFormTitle : rawTitle;
  const slug = slugify(draft.slug || (isPlaceholderTitle(rawTitle) ? untitledFormSlug : rawTitle));
  const description = draft.description.trim();

  if (!isPlaceholderTitle(rawTitle) && title.length < 2) {
    errors.title = "Enter a form title.";
  } else if (title.length > 120) {
    errors.title = "Keep the title under 120 characters.";
  }

  if (!slug) {
    errors.slug = "Enter a public link slug.";
  } else if (reservedSlugs.has(slug)) {
    errors.slug = "That slug is reserved. Choose another public link.";
  }

  if (description.length > 400) {
    errors.description = "Keep the description under 400 characters.";
  }

  if (errors.title || errors.slug || errors.description) {
    return { ok: false, errors };
  }

  return { ok: true, details: { title, slug, description } };
}

export function validateFormDraft(
  draft: FormDraft,
): { ok: true; form: FormDraft } | { ok: false; errors: FormErrors } {
  const details = validateFormDetails(draft);
  const errors: FormErrors = details.ok ? {} : { ...details.errors };
  const fieldErrors: Record<string, string> = {};
  const title = details.ok ? details.details.title : draft.title.trim();
  const slug = details.ok ? details.details.slug : slugify(draft.slug || draft.title);
  const description = details.ok ? details.details.description : draft.description.trim();

  if (draft.fields.length === 0) {
    errors.fields = "Add at least one field.";
  }

  const fields = draft.fields.map((field) => {
    const label = field.label.trim();
    const placeholder = field.placeholder.trim();
    const value = field.value.trim();
    const options = field.options.map((option) => option.trim()).filter(Boolean);

    if (label.length < 1) {
      fieldErrors[field.id] = "Give this field a label.";
    } else if (field.type === "select" && options.length < 2) {
      fieldErrors[field.id] = "A dropdown needs at least two options.";
    } else if (field.type === "hidden" && value.length < 1) {
      fieldErrors[field.id] = "Set a value for this hidden field.";
    } else if (field.type === "hidden" && value.length > 400) {
      fieldErrors[field.id] = "Keep the hidden value under 400 characters.";
    }

    return {
      ...field,
      label,
      placeholder: field.type === "hidden" ? "" : placeholder,
      value: field.type === "hidden" ? value : "",
      required: field.type === "hidden" ? false : field.required,
      crmProperty: field.crmProperty.trim(),
      options: field.type === "select" ? options : [],
      optionLabels: field.type === "select" ? field.optionLabels : {},
    };
  });

  const mapped = fields.map((field) => field.crmProperty).filter(Boolean);
  if (new Set(mapped).size !== mapped.length) {
    errors.fields = "Each HubSpot field can be used only once.";
  }

  if (mapped.length > 0 && !fields.some((field) => field.crmProperty === "email")) {
    errors.fields = "Map one field to Email so HubSpot can sync the contact.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    errors.fieldErrors = fieldErrors;
    errors.fields = errors.fields ?? "Fix the highlighted fields.";
  }

  if (errors.title || errors.slug || errors.description || errors.fields) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    form: { title, slug, description, fields, published: Boolean(draft.published) },
  };
}

export function validateAnswers(
  fields: FormField[],
  answers: Record<string, string>,
): { ok: true; answers: Record<string, string> } | { ok: false; errors: AnswerErrors } {
  const errors: AnswerErrors = {};
  const cleaned: Record<string, string> = {};

  for (const field of fields) {
    if (field.type === "hidden") {
      const hiddenValue = field.value.trim();
      if (
        hiddenValue &&
        (field.crmProperty === "email" || field.crmProperty === "work_email") &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hiddenValue)
      ) {
        errors[field.id] = "Enter a valid email.";
      }
      cleaned[field.id] = hiddenValue;
      continue;
    }

    const raw = (answers[field.id] ?? "").trim();

    if (field.type === "checkbox") {
      const checked = raw === "yes";
      if (field.required && !checked) {
        errors[field.id] = "Check this box to continue.";
      }
      cleaned[field.id] = checked ? "yes" : "no";
      continue;
    }

    if (field.required && raw.length === 0) {
      errors[field.id] = "This field is required.";
      continue;
    }

    if (!raw) {
      cleaned[field.id] = "";
      continue;
    }

    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      errors[field.id] = "Enter a valid email.";
    }

    if (field.type === "number" && Number.isNaN(Number(raw))) {
      errors[field.id] = "Enter a number.";
    }

    if (field.type === "select" && !field.options.includes(raw)) {
      errors[field.id] = "Select one of the listed options.";
    }

    if (
      (field.crmProperty === "email" || field.crmProperty === "work_email" || field.type === "email") &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)
    ) {
      errors[field.id] = "Enter a valid email.";
    }

    cleaned[field.id] = raw;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, answers: cleaned };
}

export function formNeedsHubSpotSync(fields: FormField[]) {
  return fields.some((field) => field.crmProperty);
}

export function hubSpotPropertiesFromAnswers(
  fields: FormField[],
  answers: Record<string, string>,
) {
  const properties: Record<string, string> = {};
  let email = "";

  for (const field of fields) {
    if (!field.crmProperty) continue;
    const raw = answers[field.id] ?? "";

    if (field.type === "checkbox") {
      properties[field.crmProperty] = raw === "yes" ? "true" : "false";
    } else if (raw) {
      properties[field.crmProperty] = raw;
    }

    if (field.crmProperty === "email") {
      email = raw;
    }
  }

  return { email, properties };
}
