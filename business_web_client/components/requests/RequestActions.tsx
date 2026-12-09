"use client";

import { useState } from "react";
import { Can } from "@/components/shared/Can";
import { PaymentProviderDialog } from "@/components/requests/PaymentProviderDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useCancelServiceRequest } from "@/hooks/useRequestMutations";
import { Permission } from "@/lib/permissions";
import { errorMessage } from "@/lib/requests";

/** Pay and cancel, offered only while the request awaits payment. */
export function RequestActions({ requestId, amountPaisa }: { requestId: string; amountPaisa: number }) {
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string>();
  const cancel = useCancelServiceRequest();

  return (
    <Can permission={Permission.REQUEST_CREATE}>
      <div className="flex flex-wrap gap-gutter-sm">
        <Button onClick={() => setPaying(true)}>Pay now</Button>
        <Button variant="outline" onClick={() => setCancelling(true)}>Cancel request</Button>
      </div>
      <PaymentProviderDialog open={paying} onOpenChange={setPaying} requestId={requestId} amountPaisa={amountPaisa} />
      <ConfirmDialog
        open={cancelling}
        onOpenChange={(open) => { setCancelling(open); if (!open) setError(undefined); }}
        title="Cancel this request?"
        description="The request is closed and nothing is provisioned. You can submit a new request later."
        confirmLabel="Cancel request"
        pending={cancel.isPending}
        error={error}
        onConfirm={() =>
          cancel.mutate(requestId, {
            onSuccess: () => setCancelling(false),
            onError: (failure) => setError(errorMessage(failure, "Could not cancel the request.")),
          })
        }
      />
    </Can>
  );
}
