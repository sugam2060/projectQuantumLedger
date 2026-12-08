import { MdOutlineLock } from "react-icons/md";
import { EmptyState } from "./EmptyState";

export function RestrictedState({ what }: { what: string }) {
  return (
    <EmptyState
      icon={MdOutlineLock}
      title={`You cannot view ${what}`}
      description="Your role does not include this access. Ask a business owner or admin to grant it."
    />
  );
}
