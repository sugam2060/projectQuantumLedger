/** Business permission codes (mirror of backend/src/authorization/permission.constant.ts). */
export const Permission = {
  BUSINESS_READ: "business:read",
  BUSINESS_UPDATE: "business:update",
  BRANCH_READ: "branch:read",
  BRANCH_UPDATE: "branch:update",
  TERMINAL_READ: "terminal:read",
  TERMINAL_ACTIVATE: "terminal:activate",
  TERMINAL_UPDATE: "terminal:update",
  MEMBER_READ: "member:read",
  MEMBER_INVITE: "member:invite",
  MEMBER_UPDATE: "member:update",
  MEMBER_END: "member:end",
  ROLE_READ: "role:read",
  ROLE_CREATE: "role:create",
  ROLE_UPDATE: "role:update",
  ROLE_DELETE: "role:delete",
  OVERRIDE_MANAGE: "override:manage",
  AUDIT_READ: "audit:read",
  REQUEST_CREATE: "request:create",
  REQUEST_READ: "request:read",
} as const;

export type PermissionKey = (typeof Permission)[keyof typeof Permission];
