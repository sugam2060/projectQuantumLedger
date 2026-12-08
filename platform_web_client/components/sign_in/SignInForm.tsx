"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineMail } from "react-icons/md";
import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePlatformSignIn } from "@/hooks/usePlatformSignIn";
import { safeNext } from "@/lib/auth/redirect";
import type { StatusBannerState } from "@/types/sign_in/api";
import { signInSchema, type SignInValues } from "@/types/sign_in/schemas";
import { ForgotPasswordDialog } from "./ForgotPasswordDialog";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { StatusBanner } from "@/components/shared/StatusBanner";

function bannerForApiError(error: Error): StatusBannerState {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        kind: "error",
        title: "Invalid credentials",
        message: "The email or password is incorrect. Check them and try again.",
      };
    }
    if (error.status === 429) {
      return {
        kind: "error",
        title: "Too many attempts",
        message: "Wait a minute before trying to sign in again.",
      };
    }
    if (error.status === 400) {
      return {
        kind: "error",
        title: "Check your details",
        message: "Enter a valid email address and your password.",
      };
    }
  }
  return {
    kind: "error",
    title: "Could not sign in",
    message: "The platform API is not reachable right now. Try again in a moment.",
  };
}

export function SignInForm() {
  const router = useRouter();
  const [banner, setBanner] = useState<StatusBannerState>();
  const [forgotOpen, setForgotOpen] = useState(false);
  const { mutate, isPending, isSuccess } = usePlatformSignIn();

  const {
    register,
    control,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  const onInvalid = (fieldErrors: FieldErrors<SignInValues>) => {
    const { email, password } = getValues();
    if (!email.trim() || !password) {
      setBanner({
        kind: "error",
        title: "Missing credentials",
        message: "Enter your email and password to sign in.",
      });
      return;
    }
    setBanner({
      kind: "error",
      title: "Check your details",
      message: fieldErrors.email?.message ?? "Enter a valid email address.",
    });
  };

  const onValid = ({ email, password, rememberMe }: SignInValues) => {
    setBanner(undefined);
    mutate(
      { email, password, rememberMe },
      {
        onSuccess: () => {
          setBanner({
            kind: "success",
            title: "Signed in",
            message: rememberMe
              ? "Session persisted. Loading Platform Manager Console."
              : "Session active. Loading Platform Manager Console.",
          });
          // Read at submit time (not via useSearchParams) so the page stays fully static.
          const next = new URLSearchParams(window.location.search).get("next");
          router.replace(safeNext(next));
        },
        onError: (error) => setBanner(bannerForApiError(error)),
      },
    );
  };

  return (
    <>
      {banner ? <StatusBanner {...banner} /> : null}

      <form
        onSubmit={handleSubmit(onValid, onInvalid)}
        noValidate
        className="flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative flex items-center">
            <MdOutlineMail
              aria-hidden="true"
              className="pointer-events-none absolute left-3 size-5 text-light-on-surface-variant"
            />
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="maintainer@fortispos.io"
              aria-invalid={errors.email ? true : undefined}
              className="pl-10"
              {...register("email")}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={errors.password ? true : undefined}
            {...register("password")}
          />
        </div>

        <div className="flex items-center justify-between gap-gutter-sm pt-0.5">
          <label
            htmlFor="remember-me"
            className="inline-flex cursor-pointer items-center gap-gutter-sm select-none"
          >
            <Controller
              control={control}
              name="rememberMe"
              render={({ field }) => (
                <Checkbox
                  id="remember-me"
                  name={field.name}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <span className="font-body text-body-sm text-light-on-surface">Remember me</span>
          </label>
          <Button type="button" variant="link" size="link" onClick={() => setForgotOpen(true)}>
            Forgot password?
          </Button>
        </div>

        <div className="pt-gutter-sm">
          <Button type="submit" size="lg" className="w-full" disabled={isPending || isSuccess}>
            {isPending ? "Signing in…" : "Sign in"}
          </Button>
        </div>
      </form>

      <ForgotPasswordDialog
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        defaultEmail={getValues("email").trim()}
      />
    </>
  );
}
