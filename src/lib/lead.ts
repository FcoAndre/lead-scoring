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

export const privacyPolicyVersion = "2026-12-29";
export const privacyPolicyPath = "/privacy";
export const form2SourcePage = "/form2";
export const form2Language = "en";
/** HubSpot Country/Region stores the English country name. */
export const form2Country = "Israel";
/** HubSpot Country/Region Code stores the two-letter code. */
export const form2CountryCode = "IL";

export const legitimateInterestBasis = "Legitimate interest – prospect/lead";
export const marketingConsentBasis = "Freely given consent from contact";

export type CompanySize = (typeof companySizeOptions)[number]["value"];
export type Budget = (typeof budgetOptions)[number]["value"];
export type LegalBasis = typeof legitimateInterestBasis | typeof marketingConsentBasis;

export type LeadAttribution = {
  sourcePage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  formLanguage: string;
  privacyPolicyVersion: string;
  privacyPolicyUrl: string;
};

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

export type Form2Draft = LeadDraft & {
  phone: string;
  country: string;
  privacyAccepted: boolean;
  marketingConsent: boolean;
} & LeadAttribution;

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

export type Form2Input = LeadInput & {
  phone: string;
  country: typeof form2Country;
  countryCode: typeof form2CountryCode;
  privacyAccepted: true;
  marketingConsent: boolean;
  legalBasis: LegalBasis;
} & LeadAttribution;

export type LeadIntake = {
  phone?: string;
  country?: string;
  website?: string;
  industry?: string;
  buyingRole?: string;
  timeline?: string;
  preferredChannel?: string;
  privacyAccepted?: boolean;
  privacyAcceptedAt?: string;
  privacyPolicyVersion?: string;
  privacyPolicyUrl?: string;
  marketingConsent?: boolean;
  marketingConsentAt?: string;
  legalBasis?: string;
  sourcePage?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  formLanguage?: string;
  hubspotContactId?: string;
};

export type LeadField = keyof LeadDraft;
export type Form2Field = keyof Form2Draft;
export type LeadErrors = Partial<Record<LeadField, string>>;
export type Form2Errors = Partial<Record<Form2Field, string>>;

export const emptyLeadDraft = (): LeadDraft => ({
  name: "",
  email: "",
  company: "",
  role: "",
  companySize: "",
  budget: "",
  need: "",
});

export const emptyAttribution = (): LeadAttribution => ({
  sourcePage: form2SourcePage,
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  formLanguage: form2Language,
  privacyPolicyVersion,
  privacyPolicyUrl: privacyPolicyPath,
});

export const emptyForm2Draft = (attribution: LeadAttribution = emptyAttribution()): Form2Draft => ({
  ...emptyLeadDraft(),
  phone: "",
  country: form2Country,
  privacyAccepted: false,
  marketingConsent: false,
  ...attribution,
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

export function countryLabel(value: string) {
  if (value === form2CountryCode || value === "Israel") return form2Country;
  return value;
}

export function legalBasisFor(marketingConsent: boolean): LegalBasis {
  return marketingConsent ? marketingConsentBasis : legitimateInterestBasis;
}

function clip(value: string, max = 120) {
  return value.trim().slice(0, max);
}

export function attributionFromSearch(params: {
  utm_source?: string | string[];
  utm_medium?: string | string[];
  utm_campaign?: string | string[];
}): LeadAttribution {
  const first = (value: string | string[] | undefined) =>
    clip(Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));

  return {
    ...emptyAttribution(),
    utmSource: first(params.utm_source),
    utmMedium: first(params.utm_medium),
    utmCampaign: first(params.utm_campaign),
  };
}

function phoneDigits(value: string) {
  return value.replace(/\D/g, "");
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

export function validateForm2Lead(
  draft: Form2Draft,
): { ok: true; lead: Form2Input } | { ok: false; errors: Form2Errors } {
  const base = validateLead(draft);
  const errors: Form2Errors = base.ok ? {} : { ...base.errors };
  const phone = draft.phone.trim();

  if (phoneDigits(phone).length < 8) {
    errors.phone = "Enter a phone number sales can use.";
  }

  if (!draft.privacyAccepted) {
    errors.privacyAccepted = "Accept the privacy notice to send this request.";
  }

  if (!base.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    lead: {
      ...base.lead,
      phone,
      country: form2Country,
      countryCode: form2CountryCode,
      privacyAccepted: true,
      marketingConsent: Boolean(draft.marketingConsent),
      legalBasis: legalBasisFor(Boolean(draft.marketingConsent)),
      sourcePage: clip(draft.sourcePage) || form2SourcePage,
      utmSource: clip(draft.utmSource),
      utmMedium: clip(draft.utmMedium),
      utmCampaign: clip(draft.utmCampaign),
      formLanguage: clip(draft.formLanguage) || form2Language,
      privacyPolicyVersion: clip(draft.privacyPolicyVersion) || privacyPolicyVersion,
      privacyPolicyUrl: clip(draft.privacyPolicyUrl, 200) || privacyPolicyPath,
    },
  };
}
