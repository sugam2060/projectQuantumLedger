import { Permission, type PermissionKey } from "@/lib/permissions";

export type NavIconKey = "overview" | "branches" | "team" | "terminals" | "requests" | "audit" | "settings";

/** `permission` is a plain string, so the whole list can be passed to client components. */
export type NavItem = { href: string; label: string; icon: NavIconKey; permission?: PermissionKey };

/** Every entry. The client filters them with the in-memory permissions; the backend enforces access. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/branches", label: "Branches", icon: "branches", permission: Permission.BRANCH_READ },
  { href: "/team", label: "Team", icon: "team", permission: Permission.MEMBER_READ },
  { href: "/terminals", label: "Terminals", icon: "terminals", permission: Permission.TERMINAL_READ },
  { href: "/requests", label: "Requests", icon: "requests", permission: Permission.REQUEST_READ },
  { href: "/audit-log", label: "Audit log", icon: "audit", permission: Permission.AUDIT_READ },
  { href: "/settings", label: "Business settings", icon: "settings", permission: Permission.BUSINESS_READ },
];
