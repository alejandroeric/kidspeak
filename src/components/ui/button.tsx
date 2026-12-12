import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  // KidSpeak: botones tipo "sticker" (borde de tinta y sombra dura) que se hunden al apretar.
  // Sin variante "destructive": la app no usa rojo.
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-titulo text-base font-medium whitespace-nowrap transition-[transform,box-shadow,background-color] duration-100 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "border-2 border-tinta bg-primary text-primary-foreground shadow-sticker hover:bg-violeta-hundido active:translate-y-[3px] active:shadow-sticker-hundido",
        outline:
          "border-2 border-tinta bg-superficie text-tinta shadow-sticker hover:bg-amarillo-claro active:translate-y-[3px] active:shadow-sticker-hundido",
        secondary:
          "border-2 border-tinta bg-turquesa-claro text-tinta shadow-sticker hover:brightness-95 active:translate-y-[3px] active:shadow-sticker-hundido",
        ghost: "text-tinta hover:bg-amarillo-claro",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // 56 px: más que los 48 px mínimos que pide el prompt.
        default: "h-14 px-6 has-[>svg]:px-5",
        // Ningún tamaño baja de 48 px: es una app para chicos.
        sm: "h-12 gap-1.5 px-4 has-[>svg]:px-3.5",
        lg: "h-16 px-8 text-lg has-[>svg]:px-6",
        icon: "size-14",
        "icon-sm": "size-12",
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
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
