export type DashboardSummary = {
  businesses: { total: number; active: number; inactive: number };
  businessRequests: { pending: number };
  branches: { total: number };
  terminals: { total: number; active: number; inactive: number; maintenance: number; revoked: number };
  platformUsers: { total: number; active: number };
};

export type ApiHealth = "ok" | "down" | "unknown";
