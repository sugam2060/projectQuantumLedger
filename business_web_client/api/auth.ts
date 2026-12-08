import "server-only";

import { apiFetch } from "@/api/client";
import type { InvitationPreview } from "@/types/shared/api";

/** Public: the API answers 202 whether or not the email has an account. */
export function requestPasswordReset(email: string) {
  return apiFetch<{ message: string }>("/authentication/forgot-password", {
    method: "POST",
    body: { email },
  });
}

/** Public: the emailed token is the credential. 204 on success; a bad, used or expired token is a 400. */
export function resetPassword(token: string, newPassword: string) {
  return apiFetch<Record<string, never>>("/authentication/reset-password", {
    method: "POST",
    body: { token, newPassword },
  });
}

export type RegisterOwnerBody = {
  email: string;
  name: string;
  password: string;
  redeemCode: string;
  businessId: string;
  branchId: string;
  terminalCode: string;
};

/**
 * The backend response includes a one-time `initialDeviceKey` for the first terminal. That key belongs to the
 * desktop device only, so it is dropped here on the server and never reaches the browser, logs or any store.
 */
export async function registerOwner(body: RegisterOwnerBody) {
  const { message } = await apiFetch<{ message: string }>("/authentication/register-owner", {
    method: "POST",
    body,
  });
  return { message };
}

export function previewInvitation(token: string) {
  return apiFetch<InvitationPreview>(`/invitations/preview?token=${encodeURIComponent(token)}`);
}

export type AcceptInvitationBody = {
  token: string;
  password: string;
  name?: string;
  confirmResignation?: boolean;
};

export function acceptInvitation(body: AcceptInvitationBody) {
  return apiFetch<{ businessId: string; userId: string; accountCreated: boolean }>("/invitations/accept", { method: "POST", body });
}

/** Multipart: legal/contact fields plus the three documents (JPEG, PNG or PDF, up to 10 MB each). */
export function submitBusinessRequest(form: FormData) {
  return apiFetch<{ message: string }>("/platform/businesses/request", {
    method: "POST",
    body: form,
  });
}
