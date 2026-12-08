import Link from "next/link";
import { MdOutlineSearchOff } from "react-icons/md";
import { EmptyState } from "@/components/shared/EmptyState";
import { buttonVariants } from "@/components/ui/button";

export default function AppNotFound() {
  return (
    <div className="p-gutter-lg">
      <EmptyState
        icon={MdOutlineSearchOff}
        title="Nothing here"
        description="The page does not exist, or your role does not include access to it."
        action={<Link href="/" className={buttonVariants({ variant: "outline" })}>Back to overview</Link>}
      />
    </div>
  );
}
