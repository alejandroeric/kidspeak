import { cn } from '@/lib/utils'

/** Píldora elegible (radio o checkbox oculto): con tilde cuando está elegida. */
export const clasePildora = (elegida: boolean) =>
  cn(
    'flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-1.5 font-titulo transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-noche',
    elegida ? 'border-bosque bg-turquesa-claro shadow-[inset_0_-3px_0_rgb(29_77_64/0.25)]' : 'border-linea bg-superficie hover:border-bosque/50',
  )
