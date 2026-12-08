import { MdOutlineBlock, MdOutlineCheckCircle, MdOutlineSchedule } from "react-icons/md";
import { Badge } from "@/components/ui/badge";
import type { BusinessRequestStatus } from "@/types/businesses/requests";

export function RequestStatusBadge({ status }: { status: BusinessRequestStatus }) {
  if (status === "approved") {
    return (
      <Badge variant="success">
        <MdOutlineCheckCircle aria-hidden="true" />
        Approved
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge variant="error">
        <MdOutlineBlock aria-hidden="true" />
        Rejected
      </Badge>
    );
  }
  return (
    <Badge variant="warning">
      <MdOutlineSchedule aria-hidden="true" />
      Pending review
    </Badge>
  );
}
