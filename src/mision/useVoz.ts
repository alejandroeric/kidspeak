import { useCallback, useEffect, useState } from 'react'
import type { Preferencias } from '@/perfil/perfil'
import { clipIngles, type Clip } from '@/voz/catalogo'
import { crearReproductor } from '@/voz/reproductor'

// La voz de la app para las pantallas: audios grabados con respaldo en la voz de la compu.

export type Velocidad = 'normal' | 'lenta'

type Opciones = {
  /** Lo dice sola (sin que la alumna toque nada): no suena en modo bajo estímulo. */
  auto?: boolean
  /** Cuando termina de sonar (o lo corta otro audio): apaga las ondas del parlante. */
  alTerminar?: () => void
}

export function useVoz(preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo'>) {
  const [reproductor] = useState(crearReproductor)
  useEffect(() => reproductor.parar, [reproductor])

  /** Reproduce una lista de tramos en orden, cortando lo que estuviera sonando. */
  const reproducir = useCallback(
    (clips: Clip[], { auto = false, alTerminar }: Opciones = {}) => {
      if (auto && preferencias.bajoEstimulo) return alTerminar?.()
      reproductor.reproducir(clips, preferencias.voz, alTerminar)
    },
    [reproductor, preferencias.bajoEstimulo, preferencias.voz],
  )

  /** Una oración en inglés. "lenta" es el Modo Tortuga. */
  const decir = useCallback(
    (texto: string, velocidad: Velocidad = preferencias.velocidad, alTerminar?: () => void) =>
      reproducir([clipIngles(texto, velocidad === 'lenta')], { alTerminar }),
    [reproducir, preferencias.velocidad],
  )

  return { decir, reproducir, parar: reproductor.parar }
}
