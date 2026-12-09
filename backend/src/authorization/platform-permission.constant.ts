/**
 * Permissions of Fortis staff (platform users). They are not stored per user:
 * a platform user's `role` maps to a fixed set here (they are not in the
 * `permissions` table or the seed SQL, which hold business permissions only).
 */
export const PlatformPermission = {
  BUSINESS_READ: 'platform:business:read',
  BUSINESS_PROVISION: 'platform:business:provision',
  BRANCH_CREATE: 'platform:branch:create',
  PLATFORM_USER_INVITE: 'platform:user:invite',
  PLATFORM_USER_READ: 'platform:user:read',
  PLATFORM_USER_UPDATE: 'platform:user:update',
  INVITATION_READ: 'platform:invitation:read',
  INVITATION_REVOKE: 'platform:invitation:revoke',
  BUSINESS_REQUEST_READ: 'platform:business-request:read',
  BUSINESS_REQUEST_REVIEW: 'platform:business-request:review',
  DASHBOARD_READ: 'platform:dashboard:read',
  AUDIT_READ: 'platform:audit:read',
  TERMINAL_CREATE: 'platform:terminal:create',
  REQUEST_READ: 'platform:service-request:read',
  REQUEST_REVIEW: 'platform:service-request:review',
  PRICING_READ: 'platform:pricing:read',
  PRICING_MANAGE: 'platform:pricing:manage',
} as const;

export type PlatformPermissionKey =
  (typeof PlatformPermission)[keyof typeof PlatformPermission];

/** Platform roles (platform_users.role). Bootstrap users always act as admin. */
export const PLATFORM_ROLES = ['admin', 'manager', 'support'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PLATFORM_ROLE_PERMISSIONS: Record<
  PlatformRole,
  readonly PlatformPermissionKey[]
> = {
  admin: Object.values(PlatformPermission),
  manager: [
    PlatformPermission.BUSINESS_READ,
    PlatformPermission.BUSINESS_PROVISION,
    PlatformPermission.BRANCH_CREATE,
    PlatformPermission.TERMINAL_CREATE,
    PlatformPermission.BUSINESS_REQUEST_READ,
    PlatformPermission.BUSINESS_REQUEST_REVIEW,
    PlatformPermission.DASHBOARD_READ,
    PlatformPermission.AUDIT_READ,
    PlatformPermission.REQUEST_READ,
    PlatformPermission.REQUEST_REVIEW,
    PlatformPermission.PRICING_READ,
  ],
  support: [
    PlatformPermission.BUSINESS_READ,
    PlatformPermission.BUSINESS_REQUEST_READ,
    PlatformPermission.DASHBOARD_READ,
    PlatformPermission.AUDIT_READ,
    PlatformPermission.REQUEST_READ,
    PlatformPermission.PRICING_READ,
  ],
};
