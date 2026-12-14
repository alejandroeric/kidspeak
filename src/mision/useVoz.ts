import { useCallback, useEffect, useState } from 'react'
import type { Preferencias } from '@/perfil/perfil'

// Voz del navegador (speechSynthesis): gratis, sin servidor. Si no hay voces en inglés, la app
// lo avisa con amabilidad y sigue funcionando con el texto.

export type Velocidad = 'normal' | 'lenta'
const TASA: Record<Velocidad, number> = { normal: 0.95, lenta: 0.65 }

function hayVoz(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function useVoz(preferencias: Pick<Preferencias, 'voz' | 'velocidad'>) {
  const [voces, setVoces] = useState<SpeechSynthesisVoice[]>(() => (hayVoz() ? speechSynthesis.getVoices() : []))

  useEffect(() => {
    if (!hayVoz()) return
    const actualizar = () => setVoces(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', actualizar)
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', actualizar)
      speechSynthesis.cancel()
    }
  }, [])

  const enIngles = voces.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const elegida = enIngles.find((v) => v.lang === preferencias.voz) ?? enIngles[0]

  const decir = useCallback(
    (texto: string, velocidad: Velocidad = preferencias.velocidad) => {
      if (!hayVoz()) return
      speechSynthesis.cancel()
      const frase = new SpeechSynthesisUtterance(texto)
      frase.lang = elegida?.lang ?? preferencias.voz
      if (elegida) frase.voice = elegida
      frase.rate = TASA[velocidad]
      speechSynthesis.speak(frase)
    },
    [elegida, preferencias.voz, preferencias.velocidad],
  )

  return { decir, disponible: hayVoz() && enIngles.length > 0 }
}
