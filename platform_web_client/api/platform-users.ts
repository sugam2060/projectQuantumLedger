import "server-only";

import { apiFetch } from "@/api/client";
import { platformRequest } from "@/api/platform-http";
import type { CursorPage } from "@/types/shared/api";
import type {
  InvitationStatus,
  InvitePlatformUserResponse,
  PlatformInvitation,
  PlatformUserSummary,
} from "@/types/team/api";
import type { PlatformRole } from "@/lib/auth/permissions";

export function invitePlatformUser(
  body: { name: string; email: string; role: PlatformRole },
  idempotencyKey: string,
): Promise<InvitePlatformUserResponse> {
  return platformRequest<InvitePlatformUserResponse>("/platform/users/invite", {
    method: "POST",
    body,
    headers: { "x-idempotency-key": idempotencyKey },
    returnTo: "/team",
  });
}

/** Public: the invitee has no session yet. */
export function acceptPlatformInvitation(token: string, password: string): Promise<unknown> {
  return apiFetch("/platform/users/invitations/accept", {
    method: "POST",
    body: { token, password },
    cache: "no-store",
  });
}

export function listPlatformUsers(params: { cursor?: string; limit: number }): Promise<CursorPage<PlatformUserSummary>> {
  const query = new URLSearchParams({ limit: String(params.limit) });
  if (params.cursor) query.set("cursor", params.cursor);
  return platformRequest<CursorPage<PlatformUserSummary>>(`/platform/users?${query}`, { returnTo: "/team" });
}

export function listInvitations(params: {
  status?: InvitationStatus;
  cursor?: string;
  limit: number;
}): Promise<CursorPage<PlatformInvitation>> {
  const query = new URLSearchParams({ limit: String(params.limit) });
  if (params.status) query.set("status", params.status);
  if (params.cursor) query.set("cursor", params.cursor);
  return platformRequest<CursorPage<PlatformInvitation>>(`/platform/users/invitations?${query}`, {
    returnTo: "/team?view=invitations",
  });
}

export function revokeInvitation(invitationId: string): Promise<{ message: string }> {
  return platformRequest<{ message: string }>(`/platform/users/invitations/${invitationId}/revoke`, {
    method: "POST",
  });
}
