import { useRef, useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

// Botón de audio "medalla": mientras suena lo que pidió, muestra ondas (data-sonando, en el CSS).
// `onEscuchar` recibe la función que avisa el fin; hay que pasársela al reproductor.

type Props = Omit<ComponentProps<typeof Button>, 'onClick' | 'variant'> & {
  onEscuchar: (alTerminar: () => void) => void
}

export function BotonAudio({ onEscuchar, ...props }: Props) {
  const [sonando, setSonando] = useState(false)
  // Si se vuelve a tocar mientras suena, el fin del audio anterior no tiene que apagar las ondas.
  const vez = useRef(0)
  return (
    <Button
      {...props}
      variant="medalla"
      data-sonando={sonando}
      onClick={() => {
        const estaVez = ++vez.current
        setSonando(true)
        onEscuchar(() => {
          if (estaVez === vez.current) setSonando(false)
        })
      }}
    />
  )
}
