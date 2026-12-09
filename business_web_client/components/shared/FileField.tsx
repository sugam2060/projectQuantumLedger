"use client";

import { useId } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import type { IconType } from "react-icons";
import { MdOutlineCheckCircle } from "react-icons/md";
import { Field, FieldError } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type FileFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  icon: IconType;
  accept: string;
  hint: string;
  optional?: boolean;
};

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

/** A labelled drop target backed by a native file input (keyboard and screen-reader friendly). */
export function FileField<T extends FieldValues>({
  control,
  name,
  label,
  icon: Icon,
  accept,
  hint,
  optional,
}: FileFieldProps<T>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value: unknown = field.value;
        const file = value instanceof File ? value : null;
        return (
          <Field data-invalid={fieldState.invalid} className="gap-1.5">
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span id={`${id}-label`} className="font-label text-label-md text-light-on-surface">
                {label}
              </span>
              {optional ? (
                <span className="font-body text-body-sm text-light-on-surface-variant">Optional</span>
              ) : null}
            </div>
            <label
              htmlFor={id}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-gutter-md rounded border border-dashed bg-light-surface-container-lowest p-gutter-md transition-colors duration-state-change focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-light-primary hover:bg-light-surface-container-low",
                fieldState.invalid ? "border-light-error" : "border-light-outline",
              )}
            >
              <span className="flex min-w-0 items-center gap-gutter-md">
                <span className="flex size-10 shrink-0 items-center justify-center rounded bg-light-secondary-container text-light-on-secondary-container">
                  {file ? (
                    <MdOutlineCheckCircle aria-hidden="true" className="size-5" />
                  ) : (
                    <Icon aria-hidden="true" className="size-5" />
                  )}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-label text-label-lg text-light-on-surface">
                    {file ? file.name : "Choose a file"}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {file ? formatSize(file.size) : hint}
                  </span>
                </span>
              </span>
              <span className="shrink-0 rounded border border-light-outline-variant px-gutter-sm py-1.5 font-label text-label-md text-light-on-surface">
                {file ? "Replace" : "Browse"}
              </span>
              <input
                id={id}
                type="file"
                accept={accept}
                aria-labelledby={`${id}-label`}
                aria-invalid={fieldState.invalid || undefined}
                className="sr-only"
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                onChange={(event) => field.onChange(event.target.files?.[0] ?? undefined)}
              />
            </label>
            {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
          </Field>
        );
      }}
    />
  );
}
