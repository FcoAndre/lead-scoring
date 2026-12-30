import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getPortalUser } from "@/lib/access";
import { canManageUsers, hasModule, modulePaths, portalModules } from "@/lib/modules";
import { signOut } from "@/lib/auth-actions";

const moduleNav = {
  queue: "Queue",
  email: "Email",
  handoff: "Handoff",
  sales: "Sales",
  formbuilder: "Form builder",
} as const;

export async function SiteHeader({
  current,
}: {
  current:
    | "home"
    | "form"
    | "form2"
    | "queue"
    | "formbuilder"
    | "handoff"
    | "sales"
    | "email"
    | "users"
    | "public";
}) {
  await connection();
  const user = await getPortalUser();
  const linkClass = (active: boolean) =>
    active ? "font-medium text-navy" : "text-muted hover:text-navy";

  return (
    <header className="flex items-center justify-between gap-6">
      <Link href={user ? "/" : "/login"} className="flex items-center gap-3">
        <Image
          src="/brand/logo-primary.png"
          alt=""
          width={531}
          height={590}
          priority
          className="h-10 w-auto"
        />
        <span className="flex flex-col leading-none">
          <span className="text-[1.2rem] font-semibold tracking-tight text-navy">FAS</span>
          <span className="mt-1 text-[10px] font-medium tracking-[0.14em] text-muted uppercase">
            Digital Marketing
          </span>
        </span>
      </Link>
      <nav className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 text-sm">
        {user ? (
          <>
            {portalModules
              .filter((module) => hasModule(user, module))
              .map((module) => (
                <Link
                  key={module}
                  href={modulePaths[module]}
                  className={linkClass(current === module)}
                >
                  {moduleNav[module]}
                </Link>
              ))}
            {canManageUsers(user) ? (
              <Link href="/users" className={linkClass(current === "users")}>
                Users
              </Link>
            ) : null}
            <form action={signOut}>
              <button type="submit" className="text-muted hover:text-navy">
                Sign out
              </button>
            </form>
          </>
        ) : (
          <Link href="/login" className={linkClass(false)}>
            Sign in
          </Link>
        )}
      </nav>
    </header>
  );
}
