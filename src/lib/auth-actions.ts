"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/access";
import { portalModules, type PortalModule } from "@/lib/modules";
import { createAdminSupabase, createPublicSupabase } from "@/lib/supabase";
import { createSessionSupabase } from "@/lib/supabase/server";

export type AuthFormState = { ok: false; message: string } | { ok: true } | null;

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readModules(formData: FormData): PortalModule[] {
  return portalModules.filter((module) => formData.get(`module-${module}`) === "on");
}

function safeNextPath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

async function portalHasUsers() {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase.rpc("portal_has_users");
  if (error) return true;
  return Boolean(data);
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = readText(formData, "email").toLowerCase();
  const password = readText(formData, "password");
  const next = safeNextPath(readText(formData, "next") || "/");

  if (!email || !password) {
    return { ok: false, message: "Enter your email and password." };
  }

  const supabase = await createSessionSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, message: "Those sign-in details did not match." };
  }

  redirect(next);
}

export async function signOut() {
  const supabase = await createSessionSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function createFirstAdmin(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (await portalHasUsers()) {
    return { ok: false, message: "The first admin account is already in place. Sign in instead." };
  }

  const name = readText(formData, "name");
  const email = readText(formData, "email").toLowerCase();
  const password = readText(formData, "password");

  if (name.length < 2) return { ok: false, message: "Enter the admin name." };
  if (!email.includes("@")) return { ok: false, message: "Enter a work email." };
  if (password.length < 8) return { ok: false, message: "Use a password with at least 8 characters." };

  const publicClient = createPublicSupabase();
  const created = await publicClient.rpc("create_first_admin", {
    login_email: email,
    login_password: password,
    login_name: name,
  });

  if (created.error || !created.data) {
    return { ok: false, message: created.error?.message || "Could not create the admin account." };
  }

  const supabase = await createSessionSupabase();
  const signedIn = await supabase.auth.signInWithPassword({ email, password });
  if (signedIn.error) {
    return { ok: false, message: "The admin account was created. Sign in to continue." };
  }

  redirect("/");
}

export async function createPortalUser(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const access = await assertAdmin();
  if (!access.ok) return access;

  const name = readText(formData, "name");
  const email = readText(formData, "email").toLowerCase();
  const password = readText(formData, "password");
  const role = readText(formData, "role") === "admin" ? "admin" : "member";
  const modules = role === "admin" ? [...portalModules] : readModules(formData);

  if (name.length < 2) return { ok: false, message: "Enter the person's name." };
  if (!email.includes("@")) return { ok: false, message: "Enter a work email." };
  if (password.length < 8) return { ok: false, message: "Use a password with at least 8 characters." };
  if (role === "member" && modules.length === 0) {
    return { ok: false, message: "Choose at least one module." };
  }

  const adminClient = createAdminSupabase();
  let userId = "";

  if (adminClient) {
    const created = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    });
    if (created.error || !created.data.user) {
      return { ok: false, message: created.error?.message || "Could not create this user." };
    }
    userId = created.data.user.id;
  } else {
    const session = await createSessionSupabase();
    const created = await session.rpc("create_portal_login", {
      login_email: email,
      login_password: password,
      login_name: name,
    });
    if (created.error || !created.data) {
      return { ok: false, message: created.error?.message || "Could not create this user." };
    }
    userId = String(created.data);
  }

  const supabase = await createSessionSupabase();
  const { error } = await supabase
    .from("profiles")
    .update({ name, email, role, modules, active: true })
    .eq("id", userId);

  if (error) {
    return { ok: false, message: "The login was created, but module access was not saved." };
  }

  revalidatePath("/users");
  return { ok: true };
}

export async function updatePortalUser(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const access = await assertAdmin();
  if (!access.ok) return access;

  const id = readText(formData, "id");
  const name = readText(formData, "name");
  const role = readText(formData, "role") === "admin" ? "admin" : "member";
  const modules = role === "admin" ? [...portalModules] : readModules(formData);
  const active = formData.get("active") === "on";

  if (!id) return { ok: false, message: "This user was not found." };
  if (name.length < 2) return { ok: false, message: "Enter the person's name." };
  if (role === "member" && modules.length === 0) {
    return { ok: false, message: "Choose at least one module." };
  }

  const supabase = await createSessionSupabase();

  if (access.user.id === id && (!active || role !== "admin")) {
    return { ok: false, message: "Keep your own admin access on." };
  }

  if (role !== "admin" || !active) {
    const { data: admins } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .eq("active", true);
    const otherAdmins = (admins ?? []).filter((row) => row.id !== id);
    if (otherAdmins.length === 0) {
      return { ok: false, message: "Keep at least one active admin." };
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({ name, role, modules, active })
    .eq("id", id);

  if (error) return { ok: false, message: "Could not save this user." };

  revalidatePath("/users");
  return { ok: true };
}

export async function listPortalUsers() {
  const access = await assertAdmin();
  if (!access.ok) return access;

  const supabase = await createSessionSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, name, role, modules, active, created_at")
    .order("created_at", { ascending: true });

  if (error || !data) {
    return { ok: false as const, message: "Could not load users." };
  }

  return {
    ok: true as const,
    users: data.map((row) => ({
      id: row.id as string,
      email: row.email as string,
      name: row.name as string,
      role: row.role as "admin" | "member",
      modules: portalModules.filter((module) => (row.modules as string[] | null)?.includes(module)),
      active: Boolean(row.active),
    })),
  };
}

export async function portalNeedsSetup() {
  return !(await portalHasUsers());
}
