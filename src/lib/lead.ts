export const companySizeOptions = [
  { value: "1-10", label: "1 to 10 people" },
  { value: "11-50", label: "11 to 50 people" },
  { value: "51-200", label: "51 to 200 people" },
  { value: "201-1000", label: "201 to 1,000 people" },
  { value: "1000+", label: "More than 1,000 people" },
] as const;

export const budgetOptions = [
  { value: "undefined", label: "Not defined yet" },
  { value: "up-to-5k", label: "Up to $5k" },
  { value: "5k-15k", label: "$5k to $15k" },
  { value: "15k-40k", label: "$15k to $40k" },
  { value: "40k-100k", label: "$40k to $100k" },
  { value: "over-100k", label: "Over $100k" },
] as const;

export type CompanySize = (typeof companySizeOptions)[number]["value"];
export type Budget = (typeof budgetOptions)[number]["value"];

/** What the form holds while the person is typing. Selects start empty. */
export type LeadDraft = {
  name: string;
  email: string;
  company: string;
  role: string;
  companySize: string;
  budget: string;
  need: string;
};

/** A lead that passed validation. From here, the selects have a known value. */
export type LeadInput = {
  name: string;
  email: string;
  company: string;
  role: string;
  companySize: CompanySize;
  budget: Budget;
  need: string;
};

export type LeadField = keyof LeadDraft;
export type LeadErrors = Partial<Record<LeadField, string>>;

export const emptyLeadDraft = (): LeadDraft => ({
  name: "",
  email: "",
  company: "",
  role: "",
  companySize: "",
  budget: "",
  need: "",
});

const companySizes = new Set<string>(companySizeOptions.map((option) => option.value));
const budgets = new Set<string>(budgetOptions.map((option) => option.value));

function labelFor(options: readonly { value: string; label: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function companySizeLabel(value: CompanySize) {
  return labelFor(companySizeOptions, value);
}

export function budgetLabel(value: Budget) {
  return labelFor(budgetOptions, value);
}

/**
 * Form rules, separate from the screen.
 * The browser uses this before accepting a submit. A later server route can
 * run the same function again, because a visitor can bypass the HTML.
 */
export function validateLead(
  draft: LeadDraft,
): { ok: true; lead: LeadInput } | { ok: false; errors: LeadErrors } {
  const errors: LeadErrors = {};
  const name = draft.name.trim();
  const email = draft.email.trim();
  const company = draft.company.trim();
  const role = draft.role.trim();
  const need = draft.need.trim();

  if (name.length < 2) {
    errors.name = "Enter a full name.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email.";
  }

  if (company.length < 2) {
    errors.company = "Enter the company name.";
  }

  if (role.length < 2) {
    errors.role = "Enter the job title.";
  }

  if (!companySizes.has(draft.companySize)) {
    errors.companySize = "Select the company size.";
  }

  if (!budgets.has(draft.budget)) {
    errors.budget = "Select a budget range.";
  }

  if (need.length < 20) {
    errors.need = "Describe the problem in at least one sentence (20 characters).";
  }

  if (
    errors.name ||
    errors.email ||
    errors.company ||
    errors.role ||
    errors.companySize ||
    errors.budget ||
    errors.need
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    lead: {
      name,
      email,
      company,
      role,
      companySize: draft.companySize as CompanySize,
      budget: draft.budget as Budget,
      need,
    },
  };
}
