import { Badge } from "@/components/ui/badge";
import { PAYMENT_LABELS, STATUS_LABELS } from "@/lib/requests";
import type { ServiceRequestPaymentStatus, ServiceRequestStatus } from "@/types/shared/api";

type Variant = React.ComponentProps<typeof Badge>["variant"];

const STATUS_VARIANTS: Record<ServiceRequestStatus, Variant> = {
  awaiting_payment: "warning",
  paid: "info",
  provisioned: "success",
  completed: "success",
  rejected: "error",
  cancelled: "neutral",
};

const PAYMENT_VARIANTS: Record<ServiceRequestPaymentStatus, Variant> = {
  unpaid: "neutral",
  initiated: "info",
  paid: "success",
  failed: "error",
};

export const RequestStatusBadge = ({ status }: { status: ServiceRequestStatus }) => (
  <Badge variant={STATUS_VARIANTS[status]}>{STATUS_LABELS[status]}</Badge>
);

export const PaymentStatusBadge = ({ status }: { status: ServiceRequestPaymentStatus }) => (
  <Badge variant={PAYMENT_VARIANTS[status]}>{PAYMENT_LABELS[status]}</Badge>
);
