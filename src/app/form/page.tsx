import type { Metadata } from "next";
import { LeadForm } from "@/components/lead-form";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Form — FAS",
  description: "A form to understand a lead's request before prioritizing the sales conversation.",
};

const signals = [
  {
    title: "Context",
    text: "Who is asking, which company, and how large the operation is.",
  },
  {
    title: "Fit",
    text: "Title and budget show whether the conversation is with someone who decides.",
  },
  {
    title: "Problem",
    text: "The free-text request carries the most weight on priority.",
  },
];

export const instant = false;

export default function FormPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="form" />

      <main className="mt-12 grid flex-1 items-start gap-12 lg:mt-16 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-16">
        <section>
          <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">
            Before the first conversation
          </p>
          <h1 className="mt-3 max-w-xl text-4xl leading-[1.1] font-semibold tracking-tight text-navy sm:text-5xl">
            Tell us what the company needs to solve.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-muted">
            A short form so marketing and sales can judge urgency and fit before opening the
            calendar.
          </p>

          <ol className="mt-10 space-y-5">
            {signals.map((signal, index) => (
              <li key={signal.title} className="flex gap-4">
                <span className="mt-0.5 text-lg font-semibold text-blue tabular-nums">
                  0{index + 1}
                </span>
                <div>
                  <p className="font-medium text-navy">{signal.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{signal.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <LeadForm />
      </main>
    </div>
  );
}
