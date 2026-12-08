import type { Pagination } from "@/types/shared/api";

export type BusinessSummary = {
  id: string;
  legalName: string;
  displayName: string;
  isActive: boolean;
  primaryContactNumber: string | null;
  primaryContactEmail: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BusinessListResponse = {
  data: BusinessSummary[];
  pagination: Pagination;
};

export type BusinessDetail = BusinessSummary & {
  pan: string | null;
  address: string | null;
  addressDetails: {
    country: string | null;
    city: string | null;
    postalCode: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
  } | null;
  createdBy: string | null;
};

export type BranchSummary = {
  id: string;
  businessId: string;
  name: string;
  code: string;
  address: string | null;
  contactNumber: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MembershipSummary = {
  id: string;
  isOwner: boolean;
  isActive: boolean;
  branchId: string | null;
  roleId: string | null;
  user: { id: string; email: string; name: string; status: string } | null;
  role: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
};

export type BusinessDetailResponse = {
  business: BusinessDetail;
  branches: BranchSummary[];
  memberships: MembershipSummary[];
};

export type TerminalStatus = "active" | "inactive" | "maintenance";

export type TerminalSummary = {
  id: string;
  name: string;
  status: TerminalStatus;
  /** Present on the platform branch read; treat as sensitive and never log it. */
  terminalCode?: string;
};

export type BranchEmployee = {
  membershipId: string;
  isOwner: boolean;
  branchId: string | null;
  user: { id: string; email: string; name: string; status: string } | null;
  role: { id: string; name: string; isSystem: boolean } | null;
};

export type BranchDetailResponse = {
  branch: BranchSummary;
  activeEmployeeCount: number;
  activeEmployees: BranchEmployee[];
  terminalCount: number;
  terminalCounts: Record<TerminalStatus | "total", number>;
  terminals: TerminalSummary[];
};

export type ProvisionBusinessResponse = {
  message: string;
  businessId: string;
  ownerActivationInvitationStatus: string;
};

export type CreateBranchResponse = {
  branch: { id: string; name: string };
  terminals: { id: string; name: string; terminalCode: string }[];
};
