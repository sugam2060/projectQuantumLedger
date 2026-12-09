"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useInitiatePayment } from "@/hooks/useRequestMutations";
import { formatNpr } from "@/lib/format";
import { redirectToProvider } from "@/lib/payment-redirect";
import { errorMessage, PROVIDER_LABELS } from "@/lib/requests";
import { PAYMENT_PROVIDERS } from "@/types/requests/schemas";
import type { PaymentProvider } from "@/types/shared/api";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; requestId: string; amountPaisa: number };

export function PaymentProviderDialog({ open, onOpenChange, requestId, amountPaisa }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pay {formatNpr(amountPaisa)}</DialogTitle>
          <DialogDescription>Choose a provider. You are sent to its site to pay and brought back here for verification.</DialogDescription>
        </DialogHeader>
        <ProviderForm requestId={requestId} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ProviderForm({ requestId, onCancel }: { requestId: string; onCancel: () => void }) {
  const name = useId();
  const [provider, setProvider] = useState<PaymentProvider>("esewa");
  const [error, setError] = useState<string>();
  const pay = useInitiatePayment();
  const busy = pay.isPending || pay.isSuccess;

  return (
    <form
      className="flex flex-col gap-gutter-md"
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        pay.mutate({ requestId, provider }, {
          onSuccess: redirectToProvider,
          onError: (failure) => setError(errorMessage(failure, "Could not start the payment. Try again.")),
        });
      }}
    >
      <fieldset className="flex flex-col gap-gutter-sm" disabled={busy}>
        <legend className="sr-only">Payment provider</legend>
        {PAYMENT_PROVIDERS.map((value) => (
          <label
            key={value}
            className="flex min-h-[48px] cursor-pointer items-center gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change has-checked:border-light-primary has-checked:bg-light-secondary-container has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-light-primary has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={provider === value}
              onChange={() => setProvider(value)}
              className="size-4 accent-light-primary"
            />
            {PROVIDER_LABELS[value]}
          </label>
        ))}
      </fieldset>
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Redirecting…" : `Continue with ${PROVIDER_LABELS[provider]}`}</Button>
      </DialogFooter>
    </form>
  );
}
