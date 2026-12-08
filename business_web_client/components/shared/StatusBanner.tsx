import { MdCheckCircleOutline, MdOutlineErrorOutline } from "react-icons/md";
import { cn } from "@/lib/utils";
import type { StatusBannerState } from "@/types/shared/auth";

export function StatusBanner({ kind, title, message }: StatusBannerState) {
  const Icon = kind === "error" ? MdOutlineErrorOutline : MdCheckCircleOutline;

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "flex items-start gap-gutter-sm rounded-md border p-gutter-md",
        kind === "error"
          ? "border-light-error bg-light-error-container text-light-on-error-container"
          : "border-light-success bg-light-success-container text-light-on-success-container",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="flex flex-1 flex-col gap-1">
        <span className="font-label text-label-lg">{title}</span>
        <p className="font-body text-body-sm text-pretty">{message}</p>
      </div>
    </div>
  );
}
