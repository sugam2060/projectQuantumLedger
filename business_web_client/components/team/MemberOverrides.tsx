"use client";

import { useState } from "react";
import { MdCheck, MdClose } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { useSetOverride } from "@/hooks/useTeamMutations";
import { cn } from "@/lib/utils";
import type { OverrideEffect, PermissionInfo } from "@/types/shared/api";
import { PermissionMatrix } from "./PermissionMatrix";

type MemberOverridesProps = {
  userId: string;
  catalogue: PermissionInfo[];
  overrides: { permissionKey: string; effect: OverrideEffect }[];
  effective: string[];
  canEdit: boolean;
};

type State = "inherit" | OverrideEffect;
const NEXT: Record<State, State> = { inherit: "allow", allow: "deny", deny: "inherit" };

/**
 * Per-person exceptions to the role. Each cell cycles role default -> allow -> deny. A cell always
 * shows whether the permission is effectively granted, so the result of an override is visible.
 */
export function MemberOverrides({ userId, catalogue, overrides, effective, canEdit }: MemberOverridesProps) {
  const [error, setError] = useState<string>();
  const [pendingKey, setPendingKey] = useState<string>();
  const { mutate } = useSetOverride();
  const states = new Map(overrides.map((override) => [override.permissionKey, override.effect]));
  const granted = new Set(effective);

  return (
    <div className="flex flex-col gap-gutter-sm">
      <PermissionMatrix
        catalogue={catalogue}
        caption="Permission overrides for this member"
        renderCell={(permission) => {
          const state: State = states.get(permission.key) ?? "inherit";
          const isGranted = granted.has(permission.key);
          const description = `${permission.description}. ${state === "inherit" ? "Following the role" : state === "allow" ? "Always allowed" : "Always denied"}, currently ${isGranted ? "granted" : "not granted"}.`;
          return (
            <button
              type="button"
              disabled={!canEdit || pendingKey === permission.key}
              aria-label={description}
              title={canEdit ? `${description} Press to change.` : description}
              onClick={() => {
                setError(undefined);
                setPendingKey(permission.key);
                mutate(
                  { userId, permissionKey: permission.key, effect: NEXT[state] },
                  {
                    onError: (failure) => setError(failure instanceof ApiError && failure.message ? failure.message : "Could not change the override."),
                    onSettled: () => setPendingKey(undefined),
                  },
                );
              }}
              className={cn(
                "inline-flex h-8 min-w-14 items-center justify-center gap-1 rounded border px-2 font-label text-label-sm transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:cursor-default",
                state === "allow" && "border-light-success bg-light-success-container text-light-on-success-container",
                state === "deny" && "border-light-error bg-light-error-container text-light-on-error-container",
                state === "inherit" && "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant",
                canEdit && "cursor-pointer hover:border-light-primary",
              )}
            >
              {isGranted ? <MdCheck aria-hidden="true" className="size-3.5" /> : <MdClose aria-hidden="true" className="size-3.5" />}
              {state === "inherit" ? "Role" : state === "allow" ? "Allow" : "Deny"}
            </button>
          );
        }}
      />
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
    </div>
  );
}
