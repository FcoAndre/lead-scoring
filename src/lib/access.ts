import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  canManageUsers,
  hasModule,
  portalModules,
  type PortalModule,
  type PortalUser,
} from "@/lib/modules";
import { createSessionSupabase } from "@/lib/supabase/server";

export {
  canManageUsers,
  hasModule,
  moduleLabels,
  modulePaths,
  portalModules,
  type PortalModule,
  type PortalUser,
} from "@/lib/modules";

type ProfileRow = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  modules: string[] | null;
  active: boolean;
};

function toModules(values: string[] | null | undefined): PortalModule[] {
  return portalModules.filter((module) => values?.includes(module));
}

export async function getPortalUser(): Promise<PortalUser | null> {
  try {
    await connection();
    const supabase = await createSessionSupabase();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId || typeof userId !== "string") return null;

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, email, name, role, modules, active")
      .eq("id", userId)
      .maybeSingle();

    if (error || !profile) return null;

    const row = profile as ProfileRow;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      modules: toModules(row.modules),
      active: row.active,
    };
  } catch {
    return null;
  }
}

export async function requirePortalUser() {
  const user = await getPortalUser();
  if (!user || !user.active) redirect("/login");
  return user;
}

export async function requireModule(module: PortalModule) {
  const user = await requirePortalUser();
  if (!hasModule(user, module)) redirect("/no-access");
  return user;
}

export async function requireAdmin() {
  const user = await requirePortalUser();
  if (!canManageUsers(user)) redirect("/no-access");
  return user;
}

export async function assertModule(module: PortalModule) {
  const user = await getPortalUser();
  if (!user || !user.active) {
    return { ok: false as const, message: "Sign in to use this desk." };
  }
  if (!hasModule(user, module)) {
    return { ok: false as const, message: "You do not have access to this module." };
  }
  return { ok: true as const, user };
}

export async function assertAnyModule(modules: PortalModule[]) {
  const user = await getPortalUser();
  if (!user || !user.active) {
    return { ok: false as const, message: "Sign in to use this desk." };
  }
  if (!modules.some((module) => hasModule(user, module))) {
    return { ok: false as const, message: "You do not have access to this module." };
  }
  return { ok: true as const, user };
}

export async function assertAdmin() {
  const user = await getPortalUser();
  if (!user || !user.active) {
    return { ok: false as const, message: "Sign in to manage users." };
  }
  if (!canManageUsers(user)) {
    return { ok: false as const, message: "Only an admin can manage users." };
  }
  return { ok: true as const, user };
}
