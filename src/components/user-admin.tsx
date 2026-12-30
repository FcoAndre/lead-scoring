"use client";

import { useActionState } from "react";
import {
  createPortalUser,
  updatePortalUser,
  type AuthFormState,
} from "@/lib/auth-actions";
import { moduleLabels, portalModules, type PortalModule } from "@/lib/modules";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20";

type UserRow = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  modules: PortalModule[];
  active: boolean;
};

function ModuleChoices({ selected }: { selected?: PortalModule[] }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-navy">Modules</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {portalModules.map((module) => (
          <label key={module} className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name={`module-${module}`}
              defaultChecked={selected?.includes(module)}
            />
            {moduleLabels[module]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createPortalUser, null as AuthFormState);

  return (
    <form action={action} className="mt-6 space-y-4 rounded-xl border border-line bg-card p-5 sm:p-6">
      <h2 className="text-2xl font-semibold tracking-tight text-navy">Create a user</h2>
      <p className="text-sm leading-6 text-muted">
        Choose the modules this person can open. Admins can open every module and manage users.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy">
          Name
          <input className={`${controlClassName} mt-2`} type="text" name="name" required />
        </label>
        <label className="block text-sm font-medium text-navy">
          Email
          <input className={`${controlClassName} mt-2`} type="email" name="email" required />
        </label>
      </div>
      <label className="block text-sm font-medium text-navy">
        Temporary password
        <input
          className={`${controlClassName} mt-2`}
          type="password"
          name="password"
          minLength={8}
          required
        />
      </label>
      <label className="block text-sm font-medium text-navy">
        Role
        <select className={`${controlClassName} mt-2`} name="role" defaultValue="member">
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <ModuleChoices />
      {state && !state.ok ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      {state?.ok ? <p className="text-sm text-navy">User created.</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create user"}
      </button>
    </form>
  );
}

export function EditUserForm({ user }: { user: UserRow }) {
  const [state, action, pending] = useActionState(updatePortalUser, null as AuthFormState);

  return (
    <form action={action} className="rounded-xl border border-line bg-card p-5 sm:p-6">
      <input type="hidden" name="id" value={user.id} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-navy">{user.name || user.email}</h2>
          <p className="mt-1 text-sm text-muted">{user.email}</p>
        </div>
        <p className="text-xs font-medium tracking-[0.14em] text-muted uppercase">
          {user.active ? user.role : "Inactive"}
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-navy">
          Name
          <input
            className={`${controlClassName} mt-2`}
            type="text"
            name="name"
            defaultValue={user.name}
            required
          />
        </label>
        <label className="block text-sm font-medium text-navy">
          Role
          <select className={`${controlClassName} mt-2`} name="role" defaultValue={user.role}>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </div>
      <div className="mt-4">
        <ModuleChoices selected={user.modules} />
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-foreground">
        <input type="checkbox" name="active" defaultChecked={user.active} />
        Active
      </label>
      {state && !state.ok ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      {state?.ok ? <p className="mt-3 text-sm text-navy">Saved.</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save access"}
      </button>
    </form>
  );
}
