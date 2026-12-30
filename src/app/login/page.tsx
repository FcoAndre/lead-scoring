import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { SiteHeader } from "@/components/site-header";
import { portalNeedsSetup } from "@/lib/auth-actions";

export const metadata: Metadata = {
  title: "Sign in — FAS",
  description: "Sign in to the Marketing Hub.",
};

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/";
  const needsSetup = await portalNeedsSetup();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="public" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Portal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">Sign in</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Use the account created for you. Public forms stay open without a login.
        </p>
        <LoginForm nextPath={nextPath} />
        {needsSetup ? (
          <p className="mt-6 text-sm text-muted">
            First time here?{" "}
            <Link href="/setup" className="font-medium text-navy hover:text-blue">
              Create the admin account
            </Link>
            .
          </p>
        ) : null}
      </main>
    </div>
  );
}
