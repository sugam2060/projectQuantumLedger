"use client";

import { toast } from "sonner";
import { MdCheckCircleOutline, MdClose } from "react-icons/md";

const TOAST_DURATION_MS = 5000;

/** Success toast styled after the mockup's toaster (designs/platform_sign_in.html). */
export function showSuccessToast(title: string, message: string) {
  toast.custom(
    (id) => (
      <div
        role="status"
        className="flex w-full items-start gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md shadow-[0_8px_24px_-4px_rgba(17,29,37,0.14)] sm:w-[380px]"
      >
        <MdCheckCircleOutline
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-light-secondary"
        />
        <div className="flex flex-1 flex-col gap-0.5">
          <span className="font-label text-label-lg text-light-on-surface">{title}</span>
          <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
            {message}
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => toast.dismiss(id)}
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-low hover:text-light-primary"
        >
          <MdClose aria-hidden="true" className="size-4" />
        </button>
      </div>
    ),
    { duration: TOAST_DURATION_MS },
  );
}
