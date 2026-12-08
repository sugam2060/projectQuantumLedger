import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

// Variants and sizes follow designs/platform_sign_in.html.
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center rounded border border-transparent font-label whitespace-nowrap select-none transition-colors duration-state-change outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-light-primary text-light-on-primary transition-all hover:opacity-90 active:scale-[0.99]",
        outline:
          "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low",
        secondary:
          "border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container",
        ghost:
          "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-primary",
        link: "text-light-secondary hover:text-light-primary hover:underline",
      },
      size: {
        default:
          "min-h-[40px] gap-gutter-sm px-gutter-md py-gutter-xs text-label-md",
        sm: "gap-1.5 px-gutter-sm py-1.5 text-label-md",
        lg: "min-h-[48px] gap-gutter-sm px-gutter-lg py-gutter-sm text-label-lg",
        link: "rounded-sm text-label-md",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-xs": "size-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  render,
  nativeButton,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      render={render}
      // `render={<Link />}` (or any non-button element) must not claim native button semantics,
      // otherwise Base UI warns. Pass `nativeButton` explicitly to override.
      nativeButton={nativeButton ?? !render}
      {...props}
    />
  )
}

export { Button, buttonVariants }
