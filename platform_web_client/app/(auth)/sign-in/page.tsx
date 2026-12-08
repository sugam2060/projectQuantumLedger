import type { Metadata } from "next";
import { AuthShell } from "@/components/shared/AuthShell";
import { SignInCard } from "@/components/sign_in/SignInCard";

export const metadata: Metadata = {
  title: "Platform Manager Sign In — Fortis",
};

export default function SignInPage() {
  return (
    <AuthShell>
      <SignInCard />
    </AuthShell>
  );
}
