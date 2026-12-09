"use server";

import {
  clearOverride,
  createInvitations,
  createRole,
  deleteRole,
  endMembership,
  resendInvitation,
  revokeInvitation,
  setOverride,
  updateMember,
  updateRole,
} from "@/api/team";
import { invalidInput, runAction } from "@/lib/action";
import { getAppContext } from "@/lib/auth/context";
import type { ActionResult } from "@/types/shared/action";
import type { InvitationResultStatus, Role } from "@/types/shared/api";
import {
  idRequestSchema,
  inviteRequestSchema,
  memberUpdateRequestSchema,
  overrideRequestSchema,
  roleCreateRequestSchema,
  roleUpdateRequestSchema,
} from "@/types/team/schemas";

// The business (and, for branch-limited members, the branch) always comes from the session, never from the client.
async function scope() {
  const { businessId, branchId } = await getAppContext();
  return { businessId, branchId };
}

export async function inviteAction(
  input: unknown,
): Promise<ActionResult<{ results: { email: string; status: InvitationResultStatus }[] }>> {
  const parsed = inviteRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const teamScope = await scope();
  return runAction(() =>
    createInvitations(teamScope, {
      emails: parsed.data.emails,
      roleId: parsed.data.roleId,
      // Branch routes force the branch; business-wide inviters may choose one.
      ...(teamScope.branchId ? {} : parsed.data.branchId ? { branchId: parsed.data.branchId } : {}),
    }),
  );
}

export async function resendInvitationAction(input: unknown): Promise<ActionResult<unknown>> {
  const parsed = idRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const teamScope = await scope();
  return runAction(() => resendInvitation(teamScope, parsed.data.id));
}

export async function revokeInvitationAction(input: unknown): Promise<ActionResult<unknown>> {
  const parsed = idRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const teamScope = await scope();
  return runAction(() => revokeInvitation(teamScope, parsed.data.id));
}

export async function updateMemberAction(input: unknown): Promise<ActionResult<unknown>> {
  const parsed = memberUpdateRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { userId, ...changes } = parsed.data;
  const teamScope = await scope();
  return runAction(() =>
    updateMember(teamScope, userId, {
      ...(changes.roleId ? { roleId: changes.roleId } : {}),
      ...(changes.branchId !== undefined ? { branchId: changes.branchId } : {}),
    }),
  );
}

export async function endMembershipAction(input: unknown): Promise<ActionResult<unknown>> {
  const parsed = idRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const teamScope = await scope();
  return runAction(() => endMembership(teamScope, parsed.data.id));
}

/** `inherit` removes the override so the role decides again. */
export async function overrideAction(input: unknown): Promise<ActionResult<unknown>> {
  const parsed = overrideRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await scope();
  const { userId, permissionKey, effect } = parsed.data;
  return runAction(() =>
    effect === "inherit"
      ? clearOverride(businessId, userId, permissionKey)
      : setOverride(businessId, userId, permissionKey, effect),
  );
}

export async function createRoleAction(input: unknown): Promise<ActionResult<Role>> {
  const parsed = roleCreateRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await scope();
  const { description, branchId, ...rest } = parsed.data;
  return runAction(() =>
    createRole(businessId, {
      ...rest,
      ...(description ? { description } : {}),
      ...(branchId ? { branchId } : {}),
    }),
  );
}

export async function updateRoleAction(input: unknown): Promise<ActionResult<Role>> {
  const parsed = roleUpdateRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await scope();
  const { roleId, ...body } = parsed.data;
  return runAction(() => updateRole(businessId, roleId, body));
}

export async function deleteRoleAction(input: unknown): Promise<ActionResult<unknown>> {
  const parsed = idRequestSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await scope();
  return runAction(() => deleteRole(businessId, parsed.data.id));
}

