"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { MdCheckCircleOutline, MdOutlineErrorOutline, MdOutlineHourglassEmpty } from "react-icons/md";
import { RequestStatusBadge } from "@/components/requests/RequestBadges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useVerifyPayment } from "@/hooks/useRequestMutations";
import { formatNpr } from "@/lib/format";
import { errorMessage } from "@/lib/requests";

type Props =
  | { state: "invalid" }
  | { state: "verify"; requestId: string; paymentId: string; params: Record<string, string> };

function Panel({ tone, icon: Icon, title, children }: { tone: "success" | "warning" | "error"; icon: typeof MdCheckCircleOutline; title: string; children: React.ReactNode }) {
  const color = tone === "success" ? "text-light-success" : tone === "warning" ? "text-light-warning" : "text-light-error";
  return (
    <section role="status" aria-live="polite" className="flex max-w-xl flex-col items-start gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <Icon aria-hidden="true" className={`size-8 ${color}`} />
      <h2 className="font-title text-title-md text-light-primary">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The outcome shown here comes only from the backend's verify response. The provider's own query
 * parameters are forwarded as-is and never displayed or treated as proof of payment.
 */
export function PaymentReturn(props: Props) {
  if (props.state === "invalid") {
    return (
      <Panel tone="error" icon={MdOutlineErrorOutline} title="This payment link is incomplete">
        <p className="font-body text-body-md text-light-on-surface-variant">We could not tell which request this payment belongs to. Open your requests to check its status.</p>
        <Link href="/requests" className={buttonVariants()}>Go to requests</Link>
      </Panel>
    );
  }
  return <Verifier requestId={props.requestId} paymentId={props.paymentId} params={props.params} />;
}

function Verifier({ requestId, paymentId, params }: { requestId: string; paymentId: string; params: Record<string, string> }) {
  const verify = useVerifyPayment();
  const started = useRef(false);
  const { mutate } = verify;

  useEffect(() => {
    // Strict Mode runs effects twice in development; verify once per visit.
    if (started.current) return;
    started.current = true;
    mutate({ requestId, paymentId, params });
  }, [mutate, requestId, paymentId, params]);

  const back = (
    <Link href={`/requests/${requestId}`} className={buttonVariants({ variant: "outline" })}>Back to the request</Link>
  );

  if (verify.isPending || verify.isIdle) {
    return (
      <div role="status" aria-label="Verifying payment" className="flex max-w-xl flex-col gap-gutter-sm">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <p className="font-body text-body-sm text-light-on-surface-variant">Checking your payment with the provider. Do not close this page.</p>
      </div>
    );
  }

  if (verify.isError) {
    return (
      <Panel tone="error" icon={MdOutlineErrorOutline} title="We could not verify the payment">
        <p className="font-body text-body-md text-light-on-surface-variant">
          {errorMessage(verify.error, "Verification did not complete. Try again, or check the request.")}
        </p>
        <div className="flex flex-wrap gap-gutter-sm">
          <Button onClick={() => verify.mutate({ requestId, paymentId, params })}>Try again</Button>
          {back}
        </div>
      </Panel>
    );
  }

  const { payment, request } = verify.data;
  if (payment.status === "verified") {
    return (
      <Panel tone="success" icon={MdCheckCircleOutline} title="Payment verified">
        <p className="font-body text-body-md text-light-on-surface-variant">
          We received {formatNpr(request.amountPaisa)}. The Fortis team now reviews your request and provisioning follows.
        </p>
        <p className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">Request status <RequestStatusBadge status={request.status} /></p>
        {back}
      </Panel>
    );
  }
  if (payment.status === "failed") {
    return (
      <Panel tone="error" icon={MdOutlineErrorOutline} title="Payment failed">
        <p className="font-body text-body-md text-light-on-surface-variant">The provider did not confirm this payment. You can pay again from the request.</p>
        {back}
      </Panel>
    );
  }
  return (
    <Panel tone="warning" icon={MdOutlineHourglassEmpty} title="Payment still pending">
      <p className="font-body text-body-md text-light-on-surface-variant">The provider has not confirmed the payment yet. This can take a moment. Check again shortly.</p>
      <div className="flex flex-wrap gap-gutter-sm">
        <Button onClick={() => verify.mutate({ requestId, paymentId, params })}>Check again</Button>
        {back}
      </div>
    </Panel>
  );
}
