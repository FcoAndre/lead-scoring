import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { CreateUserForm, EditUserForm } from "@/components/user-admin";
import { requireAdmin } from "@/lib/access";
import { listPortalUsers } from "@/lib/auth-actions";

export const metadata: Metadata = {
  title: "Users — FAS",
  description: "Create hub users and choose the modules they can open.",
};

export const instant = false;

export default async function UsersPage() {
  await requireAdmin();
  const result = await listPortalUsers();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-12">
      <SiteHeader current="users" />
      <main className="mt-12">
        <p className="text-xs font-semibold tracking-[0.16em] text-blue uppercase">Access</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-navy sm:text-5xl">Users</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Create a login, then choose Queue, Email, Handoff, Sales, or Form builder.
        </p>
        <CreateUserForm />
        {result.ok ? (
          <div className="mt-8 space-y-4">
            {result.users.map((user) => (
              <EditUserForm key={user.id} user={user} />
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-danger">{result.message}</p>
        )}
      </main>
    </div>
  );
}
