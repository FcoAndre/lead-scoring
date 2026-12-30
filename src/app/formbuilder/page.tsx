import type { Metadata } from "next";
import { CreateFormButton } from "@/components/create-form-button";
import { FormList } from "@/components/form-list";
import { SiteHeader } from "@/components/site-header";
import { requireModule } from "@/lib/access";
import { listForms } from "@/lib/forms";

export const metadata: Metadata = {
  title: "Form builder — FAS",
  description: "Build a form and share a public link.",
};

export const instant = false;

export default async function FormBuilderPage() {
  await requireModule("formbuilder");
  const result = await listForms();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="formbuilder" />

      <main className="mt-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Forms</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
              Form builder
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted">
              Create a form, choose the fields, and publish it when it is ready to share.
            </p>
          </div>
          <CreateFormButton />
        </div>

        {result.ok ? (
          result.forms.length === 0 ? (
            <section className="mt-10 rounded-xl border border-line bg-card p-6 sm:p-8">
              <h2 className="text-3xl font-semibold tracking-tight text-navy">No forms yet.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
                Create a form, choose the fields, and publish it when it is ready.
              </p>
            </section>
          ) : (
            <FormList forms={result.forms} />
          )
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
