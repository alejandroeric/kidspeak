import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  // English Adventure: botones "farol" del claro mágico (vidrio con brillo y sombra de color) que
  // se hunden al apretar. Los de audio son "medallas" de oro. Sin variante "destructive": la app
  // no usa rojo.
  "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full font-titulo text-base font-medium whitespace-nowrap transition-[transform,box-shadow,filter] duration-100 hover:-translate-y-px hover:brightness-105 disabled:pointer-events-none disabled:opacity-55 disabled:grayscale-[0.8] disabled:shadow-none motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        // Principal: farol dorado. Tinta oscura sobre dorado (contraste ≥ 7:1).
        default:
          "brillo-farol bg-[linear-gradient(180deg,#ffe7a3_0%,#ffbf3d_50%,#f29b12_100%)] text-[#3a2400] shadow-[0_5px_0_#b86a00,0_0_20px_rgb(255_190_70/0.5)] active:translate-y-[4px] active:shadow-[0_1px_0_#b86a00]",
        // Secundario: farol de menta.
        outline:
          "bg-[linear-gradient(180deg,#f2fffa,#bfeedb)] text-[#0d4a3c] shadow-[0_5px_0_#4fa588,0_0_14px_rgb(120_230_190/0.3)] active:translate-y-[4px] active:shadow-[0_1px_0_#4fa588]",
        secondary:
          "bg-[#d9f5ea] text-[#0d4a3c] shadow-[0_4px_0_#4fa588] active:translate-y-[3px] active:shadow-[0_1px_0_#4fa588]",
        // Audio: medalla de oro del atardecer (parlante, tortuga, escuchar).
        medalla:
          "overflow-visible border-[3px] border-[#7d4f1d] bg-[radial-gradient(circle_at_35%_30%,#fff3b8_0%,#f2c55a_35%,#c98d26_75%,#9b6514_100%)] text-[#4a2a0c] shadow-[inset_0_-4px_0_rgb(90_50_10/0.35),0_4px_0_#6d4512,0_8px_12px_rgb(60_30_8/0.3)] active:translate-y-[3px] active:shadow-[inset_0_-4px_0_rgb(90_50_10/0.35),0_1px_0_#6d4512]",
        // Hereda el color del lugar donde está: claro sobre la noche, tinta sobre papel.
        ghost: "text-current hover:bg-oro-luz/15",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // 56 px: más que los 48 px mínimos que pide el prompt.
        default: "h-14 px-6 has-[>svg]:px-5",
        // Ningún tamaño baja de 48 px: es una app para chicos.
        sm: "h-12 gap-1.5 px-4 has-[>svg]:px-3.5",
        lg: "h-16 px-8 text-lg has-[>svg]:px-6",
        icon: "size-14 [&_svg:not([class*='size-'])]:size-6",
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
