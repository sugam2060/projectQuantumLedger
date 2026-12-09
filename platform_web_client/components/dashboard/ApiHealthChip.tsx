import { MdOutlineCheckCircle, MdOutlineErrorOutline, MdOutlineHelpOutline } from "react-icons/md";
import { getApiHealth } from "@/api/platform-dashboard";
import { Badge } from "@/components/ui/badge";

export async function ApiHealthChip() {
  const health = await getApiHealth();
  if (health === "ok") {
    return (
      <Badge variant="success" className="px-2.5 py-1">
        <MdOutlineCheckCircle aria-hidden="true" />
        Platform API: healthy
      </Badge>
    );
  }
  if (health === "down") {
    return (
      <Badge variant="error" className="px-2.5 py-1">
        <MdOutlineErrorOutline aria-hidden="true" />
        Platform API: not responding
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" className="px-2.5 py-1">
      <MdOutlineHelpOutline aria-hidden="true" />
      Platform API: status unknown
    </Badge>
  );
}
