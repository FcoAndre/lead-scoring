export const portalModules = ["queue", "email", "handoff", "sales", "formbuilder"] as const;

export type PortalModule = (typeof portalModules)[number];

export type PortalUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  modules: PortalModule[];
  active: boolean;
};

export const moduleLabels: Record<PortalModule, string> = {
  queue: "Queue",
  email: "Email",
  handoff: "Handoff",
  sales: "Sales",
  formbuilder: "Form builder",
};

export const modulePaths: Record<PortalModule, string> = {
  queue: "/queue",
  email: "/email",
  handoff: "/handoff",
  sales: "/sales",
  formbuilder: "/formbuilder",
};

export function hasModule(user: PortalUser, module: PortalModule) {
  return user.active && (user.role === "admin" || user.modules.includes(module));
}

export function canManageUsers(user: PortalUser) {
  return user.active && user.role === "admin";
}
