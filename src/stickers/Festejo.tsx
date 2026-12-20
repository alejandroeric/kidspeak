import { motion } from 'motion/react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { clipIngles, clipsDeFestejo } from '@/voz/catalogo'
import { ALBUM, imagenDeSticker } from './catalogo'

// El momento de ganar un sticker: aparece grande, Katy festeja y lee el texto si está en inglés.
// Es un diálogo: el foco va al botón y no se puede tocar lo de atrás hasta pegarlo en el álbum.

type Props = {
  sticker: string
  /** Cuántos más esperan después de este. */
  quedan: number
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo' | 'idiomaKaty'>
  onPegar: () => void
}

export function Festejo({ sticker, quedan, preferencias, onPegar }: Props) {
  const datos = ALBUM.find((s) => s.id === sticker)
  const boton = useRef<HTMLButtonElement>(null)
  const { reproducir, parar } = useVoz(preferencias)

  const presentar = useEffectEvent(() => {
    boton.current?.focus()
    reproducir([...clipsDeFestejo(preferencias.idiomaKaty), ...(datos?.en ? [clipIngles(datos.en)] : [])], { auto: true })
  })
  useEffect(() => {
    presentar()
    return parar
  }, [sticker, parar])

  if (!datos) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-noche/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-festejo"
        onKeyDown={(e) => e.key === 'Escape' && onPegar()}
        className="flex w-full max-w-md flex-col items-center gap-3 rounded-[1.75rem] marco-dorado p-6 text-center"
      >
        <div className="flex items-center gap-3">
          <Katy emocion="celebrando" tamano={64} decorativa />
          <h2 id="titulo-festejo" className="text-3xl">
            ¡Ganaste un sticker!
          </h2>
        </div>
        <motion.img
          key={sticker}
          src={imagenDeSticker(sticker)}
          alt={datos.en ? `${datos.en} (${datos.es})` : datos.es}
          width={240}
          height={240}
          draggable={false}
          className="size-60"
          initial={{ scale: 0.3, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        />
        {datos.en ? (
          <p>
            <span lang="en" className="block font-titulo text-2xl">
              {datos.en}
            </span>
            <span className="text-lg text-tinta-suave">{datos.es}</span>
          </p>
        ) : (
          <p className="font-titulo text-2xl">{datos.es}</p>
        )}
        <Button ref={boton} size="lg" onClick={onPegar}>
          {quedan > 0 ? 'Pegarlo y ver el otro' : 'Pegarlo en mi álbum'}
        </Button>
      </div>
    </div>
  )
}
