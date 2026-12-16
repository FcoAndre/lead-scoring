import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "FAS Digital Marketing",
  description: "The Marketing Hub. Links to the form, the queue, and the pages that come next.",
};

const pages = [
  {
    href: "/form",
    title: "Form",
    text: "A short request. The score is saved before the first conversation.",
  },
  {
    href: "/queue",
    title: "Queue",
    text: "Leads sorted by score, from hot to cold.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="home" />

      <main className="mt-12 lg:mt-16">
        <p className="text-sm font-medium tracking-wide text-ember uppercase">
          FAS Digital Marketing
        </p>
        <h1 className="mt-3 max-w-xl font-serif text-4xl leading-[1.1] tracking-tight text-foreground sm:text-5xl">
          The Marketing Hub
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-muted">
          Each tool lives on its own page. New pages show up here as they are added.
        </p>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {pages.map((page) => (
            <li key={page.href}>
              <Link
                href={page.href}
                className="flex h-full flex-col rounded-2xl border border-line bg-card p-6 transition hover:border-foreground"
              >
                <span className="font-serif text-2xl tracking-tight text-foreground">
                  {page.title}
                </span>
                <span className="mt-2 text-sm leading-6 text-muted">{page.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
