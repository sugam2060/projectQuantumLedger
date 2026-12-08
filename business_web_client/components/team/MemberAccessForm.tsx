"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { ApiError } from "@/api/errors";
import { SelectField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { useUpdateMember } from "@/hooks/useTeamMutations";
import type { Branch, MemberDetail, Role } from "@/types/shared/api";

type Values = { roleId: string; branchId: string };

type MemberAccessFormProps = {
  member: MemberDetail;
  roles: Role[];
  branches: Branch[];
  /** Branch-limited managers cannot move people between branches. */
  canChangeBranch: boolean;
};

/** Role and branch of one member. Only the fields that changed are sent. */
export function MemberAccessForm({ member, roles, branches, canChangeBranch }: MemberAccessFormProps) {
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string }>();
  const { mutate, isPending } = useUpdateMember();
  const { control, handleSubmit, reset, formState: { isDirty } } = useForm<Values>({
    defaultValues: { roleId: member.role?.id ?? "", branchId: member.branchId ?? "" },
  });

  const onSubmit = (values: Values) => {
    const changes: { userId: string; roleId?: string; branchId?: string | null } = { userId: member.userId };
    if (values.roleId && values.roleId !== (member.role?.id ?? "")) changes.roleId = values.roleId;
    if (canChangeBranch && values.branchId !== (member.branchId ?? "")) changes.branchId = values.branchId || null;
    if (!changes.roleId && changes.branchId === undefined) return;

    setMessage(undefined);
    mutate(changes, {
      onSuccess: () => {
        reset(values);
        setMessage({ kind: "ok", text: "Access updated." });
      },
      onError: (error) =>
        setMessage({ kind: "error", text: error instanceof ApiError && error.message ? error.message : "Could not update access. Try again." }),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <SelectField control={control} name="roleId" label="Role" placeholder="Choose a role" options={roles.map((role) => ({ value: role.id, label: role.name }))} />
        <SelectField
          control={control}
          name="branchId"
          label="Branch"
          placeholder="All branches"
          options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          hint={canChangeBranch ? "Choose All branches to make this person business-wide." : "Only business-wide managers can change this."}
        />
      </div>
      <div className="flex items-center gap-gutter-md">
        <Button type="submit" disabled={isPending || !isDirty}>{isPending ? "Saving…" : "Save access"}</Button>
        {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "font-body text-body-sm text-light-error" : "font-body text-body-sm text-light-success"}>{message.text}</p> : null}
      </div>
    </form>
  );
}
