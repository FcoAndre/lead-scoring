import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { privacyPolicyVersion } from "@/lib/lead";

export const metadata: Metadata = {
  title: "Privacy notice — FAS",
  description: "How FAS Digital Marketing uses a conversation request.",
};

export const instant = false;

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="public" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Privacy</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">
          Privacy notice
        </h1>
        <p className="mt-4 text-sm text-muted">Version {privacyPolicyVersion}</p>
        <div className="mt-8 space-y-5 text-base leading-7 text-foreground">
          <p>
            FAS Digital Marketing uses the details on Form 2 to score the request, reply to the
            person, and keep the contact in HubSpot.
          </p>
          <p>
            The request itself is handled to answer the conversation. Marketing emails need a
            separate, optional consent. A person can ask FAS to correct or delete the record.
          </p>
          <p>
            The hub stores the privacy acceptance, the marketing choice, and the time of each
            decision with the lead.
          </p>
        </div>
      </main>
    </div>
  );
}
