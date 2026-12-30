import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormEditor } from "@/components/form-editor";
import { SiteHeader } from "@/components/site-header";
import { parseFormStep } from "@/lib/form";
import { requireModule } from "@/lib/access";
import { getForm, listSubmissions } from "@/lib/forms";
import { listHubSpotContactFields } from "@/lib/hubspot";

export const metadata: Metadata = {
  title: "Edit form — FAS",
  description: "Edit a form and share its public link.",
};

export const instant = false;

const timeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "short",
  timeStyle: "short",
});

export default async function FormEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string | string[] }>;
}) {
  await requireModule("formbuilder");
  const { id } = await params;
  const { step } = await searchParams;
  const result = await getForm(id);
  if (!result.ok) notFound();

  const submissions = await listSubmissions(id);
  const crm = await listHubSpotContactFields();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="formbuilder" />

      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Form builder</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
            {result.form.title}
          </h1>
          <Link href="/formbuilder" className="text-sm text-muted hover:text-navy">
            All forms
          </Link>
        </div>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Start with the form details, choose and order the fields, then publish when it is ready.
        </p>

        <div className="mt-10">
          <FormEditor
            form={result.form}
            crmFields={crm.ok ? crm.fields : []}
            crmError={crm.ok ? null : crm.message}
            initialStep={parseFormStep(step)}
          />
        </div>

        <section className="mt-10">
          <h2 className="text-2xl font-semibold tracking-tight text-navy">Responses</h2>
          {submissions.ok ? (
            submissions.submissions.length === 0 ? (
              <p className="mt-3 text-sm leading-6 text-muted">No responses yet.</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {submissions.submissions.map((submission) => (
                  <li key={submission.id} className="rounded-xl border border-line bg-card p-5">
                    <p className="text-xs text-muted">{timeFormat.format(new Date(submission.createdAt))}</p>
                    <dl className="mt-3 divide-y divide-line">
                      {result.form.fields.map((field) => (
                        <div key={field.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[10rem_1fr]">
                          <dt className="text-muted">{field.label}</dt>
                          <dd className="text-foreground">
                            {field.type === "checkbox"
                              ? submission.answers[field.id] === "yes"
                                ? "Yes"
                                : "No"
                              : submission.answers[field.id] || "—"}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ol>
            )
          ) : (
            <p className="mt-3 text-sm text-danger">{submissions.message}</p>
          )}
        </section>
      </main>
    </div>
  );
}
