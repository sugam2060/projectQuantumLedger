import type { PlatformRole } from "@/lib/auth/permissions";

export type InvitePlatformUserResponse = { message: string };

export type PlatformUserStatus = "active" | "disabled" | "suspended";

export type PlatformUserSummary = {
  id: string;
  email: string;
  name: string;
  role: PlatformRole;
  status: PlatformUserStatus;
  isBootstrap: boolean;
  createdAt: string;
};

export type InvitationStatus = "open" | "accepted" | "revoked" | "expired";

export type PlatformInvitation = {
  id: string;
  email: string;
  inviteeName: string;
  role: PlatformRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  invitedByPlatformUserId: string | null;
};
