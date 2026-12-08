import * as React from "react"
import { cn } from "@/lib/utils"

// Same field style as Input (mockup: 1px primary focus ring), multi-line.
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-[96px] w-full min-w-0 resize-y rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface transition-colors duration-state-change outline-none placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-light-error aria-invalid:focus:border-light-error aria-invalid:focus:ring-light-error",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
