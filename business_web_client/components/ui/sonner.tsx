"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

// Light-only app: no theme provider. Toasts are rendered with `toast.custom`
// (see components/shared/AppToast.tsx) so Sonner only supplies placement and timing.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      position="bottom-right"
      mobileOffset={16}
      offset={24}
      {...props}
    />
  )
}

export { Toaster }
