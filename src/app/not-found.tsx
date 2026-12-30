import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export const instant = false;

export default async function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="public" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Missing page</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy">This page was not found.</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          The form or page may have moved. Return to the hub to open another tool.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy"
        >
          Back to the hub
        </Link>
      </main>
    </div>
  );
}
