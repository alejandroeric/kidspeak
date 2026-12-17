import { TRABALENGUAS_LISTA } from '@/contenido'
import { MAPA, SONIDOS } from '../../supabase/functions/_shared/curriculo/index.ts'

// Qué se practica en "Practicá cómo suena": los sonidos difíciles de los temas que trabajó (los dice
// el mapa del programa, sin IA) y los trabalenguas fijos.

export type Practica = {
  /** También es el id de la frase de Katy que dice el consejo. */
  id: string
  tipo: 'sonido' | 'trabalenguas'
  titulo: string
  /** Lo que tiene que decir, de a uno: las palabras del sonido o el trabalenguas entero. */
  frases: string[]
  consejo: string
  /** Traducción, para los trabalenguas. */
  traduccion?: string
}

/** Los consejos de los sonidos ya estaban grabados para las explicaciones (scripts/katy-voz/explicaciones.json). */
export const idConsejoSonido = (sonido: string) => `consejo-${sonido}`
export const idConsejoTrabalenguas = (trabalenguas: string) => `trabalenguas-${trabalenguas}`

/** Los sonidos de los temas, sin repetir, en el orden en que aparecen. */
export function practicasDeSonidos(temas: readonly string[]): Practica[] {
  const ids = [...new Set(temas.flatMap((t) => MAPA.find((m) => m.id === t)?.sonidos ?? []))]
  return ids.flatMap((id) => {
    const s = SONIDOS.find((x) => x.id === id)
    return s ? [{ id: idConsejoSonido(s.id), tipo: 'sonido' as const, titulo: s.nombre, frases: s.ejemplos, consejo: s.consejo }] : []
  })
}

export const PRACTICAS_TRABALENGUAS: Practica[] = TRABALENGUAS_LISTA.map((t) => ({
  id: idConsejoTrabalenguas(t.id),
  tipo: 'trabalenguas',
  titulo: t.texto,
  frases: [t.texto],
  consejo: t.consejo,
  traduccion: t.traduccion,
}))
