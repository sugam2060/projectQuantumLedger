import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@/lib/utils"

// Field style follows designs/platform_sign_in.html (44px tall, 1px primary focus ring).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "min-h-[44px] w-full min-w-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface transition-colors duration-state-change outline-none placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-light-error aria-invalid:focus:border-light-error aria-invalid:focus:ring-light-error",
        className
      )}
      {...props}
    />
  )
}

export { Input }
