import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicForm } from "@/components/public-form";
import { SiteHeader } from "@/components/site-header";
import { getFormBySlug } from "@/lib/forms";

export const instant = false;


export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getFormBySlug(slug);
  if (!result.ok) {
    return { title: "Form — FAS" };
  }

  return {
    title: `${result.form.title} — FAS`,
    description: result.form.description || "A public form from FAS Digital Marketing.",
  };
}

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getFormBySlug(slug);
  if (!result.ok) notFound();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="public" />

      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Public form</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          {result.form.title}
        </h1>
        {result.form.description ? (
          <p className="mt-4 max-w-xl text-base leading-7 text-muted">{result.form.description}</p>
        ) : null}
        <div className="mt-8">
          <PublicForm
            form={{
              ...result.form,
              fields: result.form.fields.filter((field) => field.type !== "hidden"),
            }}
          />
        </div>
      </main>
    </div>
  );
}
