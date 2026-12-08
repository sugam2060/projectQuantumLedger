"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MdOutlineErrorOutline } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import type { SignOutState } from "@/types/shared/auth";

const INITIAL_STATE: SignOutState = { status: "idle" };

export function SignOutForm({ label = "Sign out" }: { label?: string }) {
  const [state, formAction, isPending] = useActionState(signOutAction, INITIAL_STATE);

  if (state.status === "unconfirmed") {
    return (
      <div className="flex flex-col gap-gutter-md">
        <div
          role="alert"
          className="flex items-start gap-gutter-sm rounded-md border border-light-warning bg-light-warning-container p-gutter-md text-light-on-warning-container"
        >
          <MdOutlineErrorOutline aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg">Signed out on this device</span>
            <p className="font-body text-body-sm text-pretty">
              We could not confirm that the API ended your session. It will expire on its
              own. Sign out of all devices after your next sign in if this is a
              shared computer.
            </p>
          </div>
        </div>
        <Button render={<Link href={SIGN_IN_PATH} />} size="lg" className="w-full">
          Continue to sign in
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction}>
      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? "Signing out…" : label}
      </Button>
    </form>
  );
}
