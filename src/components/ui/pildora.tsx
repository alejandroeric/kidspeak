import { Check } from 'lucide-react'

/** La tilde de una píldora elegida (la clase de la píldora está en @/lib/pildora). */
export function Tilde({ visible }: { visible: boolean }) {
  return visible ? <Check aria-hidden className="size-5 shrink-0 text-bosque" strokeWidth={3} /> : null
}
