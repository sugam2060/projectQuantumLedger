"use client";

import { useEffect } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

/**
 * Once a field shows an error, re-validate it on every change so the message clears while the
 * user fixes it (not later, on blur). A message that disappears on blur shifts the layout between
 * mouse-down and mouse-up and swallows the click on the button below it.
 */
export function useRevalidateOnChange<T extends FieldValues>({
  watch,
  trigger,
  getFieldState,
  formState,
}: Pick<UseFormReturn<T>, "watch" | "trigger" | "getFieldState" | "formState">) {
  useEffect(() => {
    const subscription = watch((_values, { name }) => {
      if (name && getFieldState(name as Path<T>, formState).error) void trigger(name as Path<T>);
    });
    return () => subscription.unsubscribe();
  }, [watch, trigger, getFieldState, formState]);
}
