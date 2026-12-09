import * as React from "react"
import { MdExpandMore } from "react-icons/md"
import { cn } from "@/lib/utils"

// Native <select> (best mobile and a11y behaviour) in the same field style as Input.
function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative flex items-center">
      <select
        data-slot="native-select"
        className={cn(
          "min-h-[44px] w-full min-w-0 cursor-pointer appearance-none rounded border border-light-outline-variant bg-light-surface-container-lowest py-gutter-sm pr-10 pl-gutter-md font-body text-body-md text-light-on-surface transition-colors duration-state-change outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-light-error",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <MdExpandMore
        aria-hidden="true"
        className="pointer-events-none absolute right-3 size-5 text-light-on-surface-variant"
      />
    </div>
  )
}

export { NativeSelect }
