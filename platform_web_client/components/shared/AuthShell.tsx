import type { ReactNode } from "react";
import { AuthAside } from "./AuthAside";
import { AuthFooter } from "./AuthFooter";
import { AuthHeader } from "./AuthHeader";

/** Split layout shared by the signed-out pages (sign-in, reset password). */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      <AuthAside />
      <div className="flex flex-col justify-between bg-light-surface lg:col-span-7">
        <AuthHeader />
        <main className="flex flex-1 items-center justify-center px-gutter-lg py-section">
          {children}
        </main>
        <AuthFooter />
      </div>
    </div>
  );
}
