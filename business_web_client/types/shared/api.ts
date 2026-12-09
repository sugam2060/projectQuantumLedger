/** Response shapes of the backend (JSON, so dates are ISO strings). Source: backend controllers and endpoints-details.md. */

export type Me = {
  user: { id: string; email: string; name: string };
  activeContext: { businessId: string; branchId: string | null } | null;
  is_owner: boolean;
  role_template: string | null;
  role_template_version: string | null;
  effectivePermissions?: string[];
  session: {
    clientType: string;
    terminalId: string | null;
    issuedAt: string | null;
    expiresAt: string | null;
    expiresInSeconds: number | null;
  };
};

export type PermissionInfo = { key: string; description: string };

export type BusinessAddress = {
  country: string;
  city: string;
  postalCode: string;
  addressLine1: string;
  addressLine2: string | null;
};

export type Business = {
  id: string;
  legalName: string;
  displayName: string;
  address: string;
  addressDetails: BusinessAddress | null;
  primaryContactNumber: string;
  primaryContactEmail: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BusinessUpdateResult = {
  businessId: string;
  updatedAt: string;
  changedFields: Record<string, unknown>;
};

export type BranchStatus = "active" | "inactive";

export type Branch = {
  id: string;
  name: string;
  code: string;
  address: string | null;
  contactNumber: string | null;
  status: BranchStatus;
  createdAt: string;
  updatedAt: string;
};

export type BranchList = { items: Branch[]; nextCursor: string | null };

export type BranchDetail = {
  branch: Branch & { businessId: string };
  summary: {
    terminals: { active: number; inactive: number; maintenance: number; total: number };
    members: { active: number; inactive: number; total: number };
  };
};

export type Role = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  branchId: string | null;
  version: number;
  permissions: string[];
};

export type Member = {
  userId: string;
  name: string;
  email: string;
  isOwner: boolean;
  branchId: string | null;
  role: { id: string; key: string; name: string } | null;
  joinedAt: string;
};

export type OverrideEffect = "allow" | "deny";

export type MemberDetail = Member & {
  overrides: { permissionKey: string; effect: OverrideEffect }[];
  effectivePermissions: string[];
};

export type InvitationStatus = "open" | "expired" | "accepted" | "revoked";

export type Invitation = {
  id: string;
  email: string;
  roleId: string | null;
  branchId: string | null;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
};

export type InvitationResultStatus =
  | "invited"
  | "already_member"
  | "already_invited"
  | "invalid"
  | "forbidden";

export type InvitationPreview = {
  email: string;
  businessName: string;
  roleName: string;
  branchName: string | null;
  expiresAt: string;
  accountExists: boolean;
};

export type TerminalStatus = "active" | "inactive" | "maintenance" | "revoked";

export type Terminal = {
  id: string;
  branchId: string;
  name: string;
  /** Activation code, returned only while the terminal is `inactive`. */
  terminalCode: string | null;
  status: TerminalStatus;
  lastActiveAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

export type AuditLogEntry = {
  id: string;
  eventType: string;
  userId: string | null;
  terminalId: string | null;
  httpMethod: string | null;
  endpointPath: string | null;
  responseStatus: number | null;
  requestId: string | null;
  clientType: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type ServiceRequestKind = "branch_create" | "terminal_create" | "terminal_revoke" | "branch_revoke";
export type ServiceRequestStatus = "awaiting_payment" | "paid" | "provisioned" | "rejected" | "cancelled" | "completed";
export type ServiceRequestPaymentStatus = "unpaid" | "initiated" | "paid" | "failed";

export type ServiceRequest = {
  id: string;
  businessId: string;
  kind: ServiceRequestKind;
  status: ServiceRequestStatus;
  paymentStatus: ServiceRequestPaymentStatus;
  /** Shape depends on `kind`; parse it with `parsePayload` before use. */
  payload: Record<string, unknown>;
  amountPaisa: number;
  currency: "NPR";
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  requestedBy: { id: string; name: string } | null;
};

export type PricingItem = { item: "branch" | "terminal"; amountPaisa: number; currency: "NPR" };
export type Pricing = { items: PricingItem[] };

export type PaymentProvider = "esewa" | "khalti" | "fonepay";

export type PaymentInitiation = {
  paymentId: string;
  provider: PaymentProvider;
  method: "GET" | "POST";
  url: string;
  fields: Record<string, string> | null;
};

export type PaymentVerification = {
  payment: { id: string; status: "initiated" | "verified" | "failed" };
  request: ServiceRequest;
};
