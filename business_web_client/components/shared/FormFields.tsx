"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import type { IconType } from "react-icons";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type BaseProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  id?: string;
  optional?: boolean;
  hint?: ReactNode;
};

function Label({ id, label, optional }: { id: string; label: string; optional?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-gutter-sm">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {optional ? (
        <span className="font-body text-body-sm text-light-on-surface-variant">Optional</span>
      ) : null}
    </div>
  );
}

type TextFieldProps<T extends FieldValues> = BaseProps<T> &
  Omit<ComponentProps<typeof Input>, "name" | "id" | "value" | "onChange" | "onBlur"> & {
    icon?: IconType;
  };

/** Label + input + hint + error, wired to react-hook-form with a Controller. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  id,
  optional,
  hint,
  icon: Icon,
  className,
  ...inputProps
}: TextFieldProps<T>) {
  const fieldId = id ?? String(name);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-1.5">
          <Label id={fieldId} label={label} optional={optional} />
          <div className="relative flex items-center">
            {Icon ? (
              <Icon
                aria-hidden="true"
                className="pointer-events-none absolute left-3 size-5 text-light-on-surface-variant"
              />
            ) : null}
            <Input
              {...inputProps}
              {...field}
              value={(field.value as string | undefined) ?? ""}
              id={fieldId}
              aria-invalid={fieldState.invalid || undefined}
              aria-describedby={hint ? `${fieldId}-hint` : undefined}
              className={cn(Icon && "pl-10", className)}
            />
          </div>
          {hint ? <FieldDescription id={`${fieldId}-hint`}>{hint}</FieldDescription> : null}
          {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
        </Field>
      )}
    />
  );
}

type TextareaFieldProps<T extends FieldValues> = BaseProps<T> &
  Omit<ComponentProps<"textarea">, "name" | "id" | "value" | "onChange" | "onBlur">;

export function TextareaField<T extends FieldValues>({
  control,
  name,
  label,
  id,
  optional,
  hint,
  className,
  ...rest
}: TextareaFieldProps<T>) {
  const fieldId = id ?? String(name);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-1.5">
          <Label id={fieldId} label={label} optional={optional} />
          <textarea
            {...rest}
            {...field}
            value={(field.value as string | undefined) ?? ""}
            id={fieldId}
            aria-invalid={fieldState.invalid || undefined}
            className={cn(
              "min-h-24 w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface transition-colors duration-state-change outline-none placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-light-error aria-invalid:focus:border-light-error aria-invalid:focus:ring-light-error",
              className,
            )}
          />
          {hint ? <FieldDescription>{hint}</FieldDescription> : null}
          {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
        </Field>
      )}
    />
  );
}

type SelectFieldProps<T extends FieldValues> = BaseProps<T> & {
  options: { value: string; label: string }[];
  placeholder?: string;
};

/** Native select: accessible by default and the right control on touch devices. */
export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  id,
  optional,
  hint,
  options,
  placeholder,
}: SelectFieldProps<T>) {
  const fieldId = id ?? String(name);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-1.5">
          <Label id={fieldId} label={label} optional={optional} />
          <select
            {...field}
            value={(field.value as string | undefined) ?? ""}
            id={fieldId}
            aria-invalid={fieldState.invalid || undefined}
            className="min-h-[44px] w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface transition-colors duration-state-change outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-light-error"
          >
            {placeholder ? <option value="">{placeholder}</option> : null}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {hint ? <FieldDescription>{hint}</FieldDescription> : null}
          {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
        </Field>
      )}
    />
  );
}

type PasswordFieldProps<T extends FieldValues> = BaseProps<T> & { autoComplete: string; placeholder?: string };

export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  id,
  hint,
  autoComplete,
  placeholder,
}: PasswordFieldProps<T>) {
  const fieldId = id ?? String(name);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-1.5">
          <Label id={fieldId} label={label} />
          <PasswordInput
            {...field}
            value={(field.value as string | undefined) ?? ""}
            id={fieldId}
            autoComplete={autoComplete}
            placeholder={placeholder}
            toggleLabel={label.toLowerCase()}
            aria-invalid={fieldState.invalid || undefined}
          />
          {hint ? <FieldDescription>{hint}</FieldDescription> : null}
          {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
        </Field>
      )}
    />
  );
}
