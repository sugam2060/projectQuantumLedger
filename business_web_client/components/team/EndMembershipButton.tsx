"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/api/errors";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useEndMembership } from "@/hooks/useTeamMutations";

export function EndMembershipButton({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const { mutate, isPending } = useEndMembership();

  return (
    <>
      <Button variant="outline" className="border-light-error text-light-error" onClick={() => { setError(undefined); setOpen(true); }}>
        End membership
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`End ${name}'s membership?`}
        description="They lose access to this business immediately. Their account is kept and they can be invited again."
        confirmLabel="End membership"
        pending={isPending}
        error={error}
        onConfirm={() =>
          mutate(userId, {
            onSuccess: () => router.replace("/team"),
            onError: (failure) => setError(failure instanceof ApiError && failure.message ? failure.message : "Could not end the membership."),
          })
        }
      />
    </>
  );
}
