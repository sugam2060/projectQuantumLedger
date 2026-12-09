// Permission keys and roles: mirror of backend/src/authorization/platform-permission.constant.ts. Which
// permissions a role holds is NOT duplicated here: the session store gets the list from
// GET /platform/user/me. The backend remains the enforcement point.

export const PlatformPermission = {
  BUSINESS_READ: "platform:business:read",
  BUSINESS_PROVISION: "platform:business:provision",
  BRANCH_CREATE: "platform:branch:create",
  PLATFORM_USER_INVITE: "platform:user:invite",
  PLATFORM_USER_READ: "platform:user:read",
  PLATFORM_USER_UPDATE: "platform:user:update",
  INVITATION_READ: "platform:invitation:read",
  INVITATION_REVOKE: "platform:invitation:revoke",
  BUSINESS_REQUEST_READ: "platform:business-request:read",
  BUSINESS_REQUEST_REVIEW: "platform:business-request:review",
  DASHBOARD_READ: "platform:dashboard:read",
  AUDIT_READ: "platform:audit:read",
  TERMINAL_CREATE: "platform:terminal:create",
  REQUEST_READ: "platform:service-request:read",
  REQUEST_REVIEW: "platform:service-request:review",
  PRICING_READ: "platform:pricing:read",
  PRICING_MANAGE: "platform:pricing:manage",
} as const;

export type PlatformPermissionKey = (typeof PlatformPermission)[keyof typeof PlatformPermission];

export const PLATFORM_ROLES = ["admin", "manager", "support"] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PLATFORM_ROLE_LABELS: Record<PlatformRole, string> = {
  admin: "Platform admin",
  manager: "Platform manager",
  support: "Support",
};
