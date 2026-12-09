import {
  MdOutlineBlock,
  MdOutlineCheckCircle,
  MdOutlineErrorOutline,
  MdOutlinePayments,
  MdOutlineSchedule,
} from "react-icons/md";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, type PaymentStatus, type ServiceRequestStatus } from "@/types/requests/api";

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  switch (status) {
    case "paid":
      return (
        <Badge variant="success">
          <MdOutlineCheckCircle aria-hidden="true" />
          Paid
        </Badge>
      );
    case "initiated":
      return (
        <Badge variant="info">
          <MdOutlinePayments aria-hidden="true" />
          Payment started
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="error">
          <MdOutlineErrorOutline aria-hidden="true" />
          Payment failed
        </Badge>
      );
    case "unpaid":
      return (
        <Badge variant="warning">
          <MdOutlineSchedule aria-hidden="true" />
          Unpaid
        </Badge>
      );
  }
}

const STATUS_VARIANT: Record<ServiceRequestStatus, "success" | "warning" | "error" | "info" | "neutral"> = {
  awaiting_payment: "warning",
  paid: "info",
  provisioned: "success",
  completed: "success",
  rejected: "error",
  cancelled: "neutral",
};

export function ServiceRequestStatusBadge({ status }: { status: ServiceRequestStatus }) {
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      {status === "rejected" || status === "cancelled" ? <MdOutlineBlock aria-hidden="true" /> : null}
      {STATUS_LABELS[status]}
    </Badge>
  );
}
