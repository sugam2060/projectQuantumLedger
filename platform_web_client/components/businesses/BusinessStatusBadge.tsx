import { MdOutlineBlock, MdOutlineCheckCircle } from "react-icons/md";
import { Badge } from "@/components/ui/badge";

export function ActiveStatusBadge({ isActive, inactiveLabel = "Inactive" }: { isActive: boolean; inactiveLabel?: string }) {
  return isActive ? (
    <Badge variant="success">
      <MdOutlineCheckCircle aria-hidden="true" />
      Active
    </Badge>
  ) : (
    <Badge variant="neutral">
      <MdOutlineBlock aria-hidden="true" />
      {inactiveLabel}
    </Badge>
  );
}
