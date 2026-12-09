import { Badge } from "@/components/ui/badge";

type BadgeVariant = React.ComponentProps<typeof Badge>["variant"];

const VARIANTS: Record<string, BadgeVariant> = {
  active: "success",
  open: "info",
  accepted: "success",
  inactive: "neutral",
  expired: "warning",
  revoked: "error",
  maintenance: "warning",
};

const LABELS: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  maintenance: "Maintenance",
  revoked: "Revoked",
  open: "Pending",
  expired: "Expired",
  accepted: "Accepted",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={VARIANTS[status] ?? "neutral"}>{LABELS[status] ?? status}</Badge>;
}
