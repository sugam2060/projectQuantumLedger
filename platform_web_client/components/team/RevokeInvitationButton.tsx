"use client";

import { useRouter } from "next/navigation";
import { showSuccessToast } from "@/components/shared/AppToast";
import { Button } from "@/components/ui/button";
import { useRevokeInvitation } from "@/hooks/useRevokeInvitation";
import { toast } from "sonner";

export function RevokeInvitationButton({ invitationId, inviteeName }: { invitationId: string; inviteeName: string }) {
  const router = useRouter();
  const { mutate, isPending } = useRevokeInvitation();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isPending}
      aria-label={`Revoke invitation for ${inviteeName}`}
      className="text-light-error hover:bg-light-error-container"
      onClick={() =>
        mutate(invitationId, {
          onSuccess: (result) => {
            if (!result.ok) {
              toast.error(result.message);
              return;
            }
            showSuccessToast("Invitation revoked", `${inviteeName} can no longer use the link.`);
            router.refresh();
          },
          onError: () => toast.error("The platform API is not reachable right now."),
        })
      }
    >
      {isPending ? "Revoking…" : "Revoke"}
    </Button>
  );
}
