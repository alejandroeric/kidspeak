import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

// Botón de audio "medalla": mientras suena lo que pidió, muestra ondas (data-sonando, en el CSS).
// `onEscuchar` recibe la función que avisa el fin; hay que pasársela al reproductor.

type Props = Omit<ComponentProps<typeof Button>, 'onClick' | 'variant'> & {
  onEscuchar: (alTerminar: () => void) => void
  /** Avisa cada vez que empieza o termina de sonar (por ejemplo, para que Vichu hable). */
  onSonando?: (sonando: boolean) => void
}

export function BotonAudio({ onEscuchar, onSonando, ...props }: Props) {
  const [sonando, setSonando] = useState(false)
  // Si se vuelve a tocar mientras suena, el fin del audio anterior no tiene que apagar las ondas.
  const vez = useRef(0)
  // Solo los cambios de verdad (prende/apaga), así quien cuente los avisos nunca se desfasa.
  const avisar = useEffectEvent((s: boolean) => onSonando?.(s))
  const antes = useRef(false)
  useEffect(() => {
    if (antes.current === sonando) return
    antes.current = sonando
    avisar(sonando)
  }, [sonando])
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
