"use client";

import type { ComponentProps } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type FormTextFieldProps<TInput extends FieldValues, TOutput> = {
  // TContext is `any` in react-hook-form's own Control default; unknown rejects valid controls here.
  control: Control<TInput, unknown, TOutput>;
  name: FieldPath<TInput>;
  label: string;
  description?: string;
} & Omit<ComponentProps<typeof Input>, "name" | "value" | "onChange" | "onBlur" | "ref" | "defaultValue">;

/** react-hook-form Controller + shadcn Field + Input: label, hint, invalid state and error in one place. */
export function FormTextField<TInput extends FieldValues, TOutput>({
  control,
  name,
  label,
  description,
  id,
  ...inputProps
}: FormTextFieldProps<TInput, TOutput>) {
  const inputId = id ?? `field-${name}`;
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
          <Input
            {...inputProps}
            {...field}
            value={typeof field.value === "string" ? field.value : ""}
            id={inputId}
            aria-invalid={fieldState.invalid}
          />
          {description ? <FieldDescription>{description}</FieldDescription> : null}
          {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
        </Field>
      )}
    />
  );
}
