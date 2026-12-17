import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

// Restyled to docs/05-ui-design.md "Core components".
// Primary: jacaranda fill, 48 px tall, 12 px corners. One per screen.
// Secondary: jacaranda outline and text.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control text-body font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:bg-jacaranda-mist disabled:text-ink-muted disabled:border-transparent aria-busy:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        primary: "bg-jacaranda text-on-jacaranda hover:bg-jacaranda/90 active:bg-jacaranda/80",
        secondary:
          "border-2 border-jacaranda bg-surface text-jacaranda hover:bg-jacaranda-mist active:bg-jacaranda-mist",
        ghost: "text-jacaranda hover:bg-jacaranda-mist active:bg-jacaranda-mist",
        link: "text-jacaranda underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-6",
        sm: "h-11 px-4",
        icon: "size-12",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Shows a spinner and keeps the label (docs/05). */
    loading?: boolean;
  };

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
