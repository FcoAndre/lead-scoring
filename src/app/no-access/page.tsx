import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { requirePortalUser } from "@/lib/access";

export const metadata: Metadata = {
  title: "No access — FAS",
  description: "This account cannot open that module.",
};

export const instant = false;

export default async function NoAccessPage() {
  await requirePortalUser();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="public" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Access</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          This module is closed for your account.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Ask an admin to add the module, then open it from the hub.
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
