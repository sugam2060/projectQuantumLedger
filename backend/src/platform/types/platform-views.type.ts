import type { PlatformInvitationStatus } from '../dto/list-platform-invitations-query.dto';

/** One business request in the review list (no document links). */
export type BusinessRequestListItem = {
  id: string;
  legalName: string;
  displayName: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
  address: {
    country: string;
    city: string;
    postalCode: string;
    addressLine1: string;
    addressLine2: string | null;
  };
  status: string;
  reviewedAt: Date | null;
  reviewNotes: string | null;
  provisionedBusinessId: string | null;
  createdAt: Date;
};

export type BusinessRequestDetail = BusinessRequestListItem & {
  reviewedBy: string | null;
  documents: {
    panCardFront: string;
    panCardBack: string;
    businessRegistrationCertificate: string;
  };
};

export type PlatformUserItem = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  isBootstrap: boolean;
  createdAt: Date;
};

export type PlatformInvitationItem = {
  id: string;
  email: string;
  inviteeName: string | null;
  role: string | null;
  status: PlatformInvitationStatus;
  expiresAt: Date;
  createdAt: Date;
  invitedByPlatformUserId: string | null;
};

export type PlatformSummary = {
  businesses: { total: number; active: number; inactive: number };
  businessRequests: { pending: number };
  branches: { total: number };
  terminals: {
    total: number;
    active: number;
    inactive: number;
    maintenance: number;
    revoked: number;
  };
  platformUsers: { total: number; active: number };
};
