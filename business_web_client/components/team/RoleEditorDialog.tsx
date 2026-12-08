"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError } from "@/api/errors";
import { SelectField, TextareaField, TextField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { useCreateRole, useUpdateRole } from "@/hooks/useTeamMutations";
import type { Branch, PermissionInfo, Role } from "@/types/shared/api";
import { roleFormSchema, type RoleFormValues } from "@/types/team/schemas";
import { PermissionMatrix } from "./PermissionMatrix";

type RoleEditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when editing; the branch of an existing role is fixed. */
  role?: Role | undefined;
  catalogue: PermissionInfo[];
  branches: Branch[];
  /** System roles and users without `role:update` can look but not change. */
  readOnly?: boolean;
};

export function RoleEditorDialog(props: RoleEditorDialogProps) {
  const { open, onOpenChange, role } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{role ? (props.readOnly ? role.name : `Edit ${role.name}`) : "Create role"}</DialogTitle>
          <DialogDescription>
            Choose what people with this role can do. Changes apply the next time their session refreshes.
          </DialogDescription>
        </DialogHeader>
        {/* Remount per role so the form always starts from that role's values. */}
        <RoleForm key={role?.id ?? "new"} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function RoleForm({ onOpenChange, role, catalogue, branches, readOnly = false }: RoleEditorDialogProps) {
  const [error, setError] = useState<string>();
  const create = useCreateRole();
  const update = useUpdateRole();
  const pending = create.isPending || update.isPending;

  const { control, handleSubmit } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: {
      name: role?.name ?? "",
      description: role?.description ?? "",
      branchId: role?.branchId ?? "",
      permissions: role?.permissions ?? [],
    },
  });

  const onSuccess = () => onOpenChange(false);
  const onError = (failure: Error) =>
    setError(
      failure instanceof ApiError && failure.message
        ? failure.message
        : "Could not save the role. Try again in a moment.",
    );

  const onSubmit = (values: RoleFormValues) => {
    setError(undefined);
    if (role) {
      update.mutate(
        { roleId: role.id, name: values.name, description: values.description, permissions: values.permissions },
        { onSuccess, onError },
      );
    } else {
      create.mutate(
        { name: values.name, description: values.description, branchId: values.branchId || undefined, permissions: values.permissions },
        { onSuccess, onError },
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <TextField control={control} name="name" label="Role name" placeholder="Shift supervisor" maxLength={60} disabled={readOnly} />
        {role ? (
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Branch</span>
            <p className="flex min-h-[44px] items-center rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-body text-body-md text-light-on-surface-variant">
              {branches.find((branch) => branch.id === role.branchId)?.name ?? "All branches"}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">The branch of a role cannot change.</p>
          </div>
        ) : (
          <SelectField
            control={control}
            name="branchId"
            label="Limit to a branch"
            optional
            placeholder="All branches"
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            hint="Fixed after creation."
          />
        )}
      </div>
      <TextareaField control={control} name="description" label="Description" optional maxLength={200} rows={2} disabled={readOnly} />

      <Controller
        control={control}
        name="permissions"
        render={({ field, fieldState }) => {
          const granted = new Set(field.value);
          const toggle = (key: string, on: boolean) => {
            const next = new Set(granted);
            if (on) next.add(key);
            else next.delete(key);
            field.onChange([...next]);
          };
          return (
            <Field data-invalid={fieldState.invalid} className="gap-gutter-sm">
              <PermissionMatrix
                catalogue={catalogue}
                caption="Permissions granted by this role"
                renderCell={(permission) => (
                  <Checkbox
                    checked={granted.has(permission.key)}
                    onCheckedChange={(checked) => toggle(permission.key, checked)}
                    aria-label={permission.description}
                    title={permission.description}
                    disabled={readOnly}
                  />
                )}
                renderRowAction={(_resource, permissions) => {
                  const all = permissions.every((permission) => granted.has(permission.key));
                  return (
                    <Checkbox
                      checked={all}
                      onCheckedChange={(checked) => {
                        const next = new Set(granted);
                        for (const permission of permissions) {
                          if (checked) next.add(permission.key);
                          else next.delete(permission.key);
                        }
                        field.onChange([...next]);
                      }}
                      aria-label={`Select every ${permissions[0]?.key.split(":")[0] ?? ""} permission`}
                      disabled={readOnly}
                    />
                  );
                }}
              />
              {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
            </Field>
          );
        }}
      />

      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{readOnly ? "Close" : "Cancel"}</Button>
        {readOnly ? null : <Button type="submit" disabled={pending}>{pending ? "Saving…" : role ? "Save role" : "Create role"}</Button>}
      </DialogFooter>
    </form>
  );
}
