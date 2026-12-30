import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { requirePortalUser } from "@/lib/access";
import { canManageUsers, hasModule } from "@/lib/modules";

export const metadata: Metadata = {
  title: "FAS Digital Marketing",
  description: "The Marketing Hub. Where marketing meets technology.",
};

export const instant = false;

const pages = [
  {
    href: "/queue",
    module: "queue" as const,
    title: "Queue",
    text: "Leads sorted by score, from hot to cold.",
  },
  {
    href: "/email",
    module: "email" as const,
    title: "Email",
    text: "Write the goal, then review the agent plan and the draft.",
  },
  {
    href: "/handoff",
    module: "handoff" as const,
    title: "Handoff",
    text: "Review the lead, then choose nurture, MQL, or SQL. HubSpot keeps the record.",
  },
  {
    href: "/sales",
    module: "sales" as const,
    title: "Sales",
    text: "Approved SQL leads, with the brief, the HubSpot deal, and the first-touch SLA.",
  },
  {
    href: "/formbuilder",
    module: "formbuilder" as const,
    title: "Form builder",
    text: "Build a form and keep a public link for each one.",
  },
];

export default async function Home() {
  const user = await requirePortalUser();
  const visible = pages.filter((page) => hasModule(user, page.module));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="home" />

      <main className="mt-12 lg:mt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">
              Strategy / Technology / Growth
            </p>
            <h1 className="mt-4 max-w-xl text-4xl leading-[1.1] font-semibold tracking-tight text-navy sm:text-6xl">
              The Marketing Hub
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-foreground">
              Where marketing meets technology.
            </p>
            <p className="mt-3 max-w-xl text-base leading-7 text-muted">
              {user.name ? `${user.name}, these` : "These"} are the tools on your account.
            </p>
          </div>
          <Image
            src="/brand/logo-primary.png"
            alt=""
            width={531}
            height={590}
            priority
            className="mx-auto hidden h-auto w-full max-w-[220px] lg:block"
          />
        </div>

        {visible.length === 0 && !canManageUsers(user) ? (
          <p className="mt-12 text-sm leading-6 text-muted">
            This account has no modules yet. Ask an admin to add access.
          </p>
        ) : (
          <ul className="mt-12 grid gap-4 sm:grid-cols-2">
            {visible.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  className="flex h-full flex-col rounded-xl border border-line bg-card p-6 transition hover:border-blue"
                >
                  <span className="text-2xl font-semibold tracking-tight text-navy">{page.title}</span>
                  <span className="mt-2 text-sm leading-6 text-muted">{page.text}</span>
                </Link>
              </li>
            ))}
            {canManageUsers(user) ? (
              <li>
                <Link
                  href="/users"
                  className="flex h-full flex-col rounded-xl border border-line bg-card p-6 transition hover:border-blue"
                >
                  <span className="text-2xl font-semibold tracking-tight text-navy">Users</span>
                  <span className="mt-2 text-sm leading-6 text-muted">
                    Create a login and choose the modules that person can open.
                  </span>
                </Link>
              </li>
            ) : null}
          </ul>
        )}
      </main>
    </div>
  );
}
