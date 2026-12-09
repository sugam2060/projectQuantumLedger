import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";

export default function AppNotFound() {
  return (
    <main className="flex-1 p-gutter-lg">
      <EmptyState
        title="We could not find that page"
        message="The record may have been removed, or the link is incomplete."
        action={
          <Button render={<Link href="/businesses" />} variant="outline" size="sm">
            Back to businesses
          </Button>
        }
      />
    </main>
  );
}
