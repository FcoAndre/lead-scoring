import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SetupForm } from "@/components/setup-form";
import { SiteHeader } from "@/components/site-header";
import { portalNeedsSetup } from "@/lib/auth-actions";

export const metadata: Metadata = {
  title: "Create admin — FAS",
  description: "Create the first Marketing Hub admin account.",
};

export const instant = false;

export default async function SetupPage() {
  if (!(await portalNeedsSetup())) redirect("/login");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="public" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Portal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Create the admin account
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          This first account can open every module and create the rest of the team.
        </p>
        <SetupForm />
        <p className="mt-6 text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-navy hover:text-blue">
            Sign in
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
