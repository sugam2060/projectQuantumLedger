import "server-only";

import { cache } from "react";
import { authedFetch } from "@/api/authed";
import type {
  Invitation,
  InvitationResultStatus,
  Member,
  MemberDetail,
  OverrideEffect,
  Role,
} from "@/types/shared/api";

const base = (businessId: string) => `/businesses/${businessId}`;

/**
 * Members and invitations exist under the business and under `/branches/:branchId`. A branch-scoped
 * member (for example a branch manager) only has permissions at their branch, so their calls must use
 * the branch routes; business-wide members and owners use the business routes.
 */
export type TeamScope = { businessId: string; branchId: string | null };

const scoped = ({ businessId, branchId }: TeamScope) =>
  branchId ? `${base(businessId)}/branches/${branchId}` : base(businessId);

export const listMembers = cache((businessId: string, branchId: string | null) =>
  authedFetch<Member[]>(`${scoped({ businessId, branchId })}/members`),
);

export const getMember = cache((businessId: string, branchId: string | null, userId: string) =>
  authedFetch<MemberDetail>(`${scoped({ businessId, branchId })}/members/${userId}`),
);

export function updateMember(
  scope: TeamScope,
  userId: string,
  body: { roleId?: string; branchId?: string | null },
) {
  return authedFetch<MemberDetail>(`${scoped(scope)}/members/${userId}`, {
    method: "PATCH",
    body,
  });
}

export function endMembership(scope: TeamScope, userId: string) {
  return authedFetch<unknown>(`${scoped(scope)}/members/${userId}/end-membership`, {
    method: "POST",
  });
}

export function setOverride(
  businessId: string,
  userId: string,
  permissionKey: string,
  effect: OverrideEffect,
) {
  return authedFetch<unknown>(
    `${base(businessId)}/members/${userId}/overrides/${encodeURIComponent(permissionKey)}`,
    { method: "PUT", body: { effect } },
  );
}

export function clearOverride(businessId: string, userId: string, permissionKey: string) {
  return authedFetch<unknown>(
    `${base(businessId)}/members/${userId}/overrides/${encodeURIComponent(permissionKey)}`,
    { method: "DELETE" },
  );
}

export const listInvitations = cache((businessId: string, branchId: string | null) =>
  authedFetch<Invitation[]>(`${scoped({ businessId, branchId })}/invitations`),
);

export function createInvitations(
  scope: TeamScope,
  body: { emails: string[]; roleId: string; branchId?: string },
) {
  return authedFetch<{ results: { email: string; status: InvitationResultStatus }[] }>(
    `${scoped(scope)}/invitations`,
    { method: "POST", body },
  );
}

export function resendInvitation(scope: TeamScope, invitationId: string) {
  return authedFetch<unknown>(`${scoped(scope)}/invitations/${invitationId}/resend`, {
    method: "POST",
  });
}

export function revokeInvitation(scope: TeamScope, invitationId: string) {
  return authedFetch<unknown>(`${scoped(scope)}/invitations/${invitationId}`, {
    method: "DELETE",
  });
}

export const listRoles = cache((businessId: string) =>
  authedFetch<Role[]>(`${base(businessId)}/roles`),
);

export type RoleInput = {
  name: string;
  description?: string;
  branchId?: string;
  permissions: string[];
};

export function createRole(businessId: string, body: RoleInput) {
  return authedFetch<Role>(`${base(businessId)}/roles`, { method: "POST", body });
}

export function updateRole(
  businessId: string,
  roleId: string,
  body: { name?: string; description?: string; permissions?: string[] },
) {
  return authedFetch<Role>(`${base(businessId)}/roles/${roleId}`, { method: "PATCH", body });
}

export function deleteRole(businessId: string, roleId: string) {
  return authedFetch<unknown>(`${base(businessId)}/roles/${roleId}`, { method: "DELETE" });
}
