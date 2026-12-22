import { TRABALENGUAS_LISTA, type TrabalenguasNuevo } from '@/contenido'
import { elegir } from '@/juegos/datosJuegos'
import { MAPA, SONIDOS } from '../../supabase/functions/_shared/curriculo/index.ts'

// Qué se practica en "Practicá cómo suena": los sonidos difíciles de los temas que trabajó (los dice
// el mapa del programa, sin IA), las palabras y frases de un tema (delTema.ts) y los trabalenguas fijos.

export type Practica = {
  /** También es el id de la frase de Katy que dice el consejo. */
  id: string
  tipo: 'sonido' | 'tema' | 'trabalenguas'
  titulo: string
  /** Lo que tiene que decir, de a uno: las palabras del sonido, las palabras y frases del tema o el trabalenguas entero. */
  frases: string[]
  /** Cómo poner la boca. Las palabras y frases de un tema no tienen: mezclan sonidos. */
  consejo?: string
  /** La traducción de cada frase, si la hay. */
  traducciones?: Record<string, string>
  /** Si cada frase tiene su propio consejo (los trabalenguas de un tema), la práctica de cada una. */
  deFrase?: Record<string, Practica>
}

/** De qué práctica vienen en el cuaderno las palabras y frases de un tema. */
export const ID_DEL_TEMA = 'del-tema'

/** Los consejos de los sonidos ya estaban grabados para las explicaciones (scripts/katy-voz/explicaciones.json). */
export const idConsejoSonido = (sonido: string) => `consejo-${sonido}`
export const idConsejoTrabalenguas = (trabalenguas: string) => `trabalenguas-${trabalenguas}`

/** Los sonidos de los temas, sin repetir, en el orden en que aparecen. */
export function practicasDeSonidos(temas: readonly string[]): Practica[] {
  const ids = [...new Set(temas.flatMap((t) => MAPA.find((m) => m.id === t)?.sonidos ?? []))]
  return ids.flatMap((id) => {
    const s = SONIDOS.find((x) => x.id === id)
    return s ? [practicaDeSonido(s)] : []
  })
}

const practicaDeSonido = (s: (typeof SONIDOS)[number]): Practica => ({
  id: idConsejoSonido(s.id),
  tipo: 'sonido',
  titulo: s.nombre,
  frases: s.ejemplos,
  consejo: s.consejo,
})

export const PRACTICAS_TRABALENGUAS: Practica[] = TRABALENGUAS_LISTA.map((t) => ({
  id: idConsejoTrabalenguas(t.id),
  tipo: 'trabalenguas',
  titulo: t.texto,
  frases: [t.texto],
  consejo: t.consejo,
  traducciones: { [t.texto]: t.traduccion },
}))

/** Uno de los que escribió la IA, con el consejo (ya grabado) del sonido que entrena. */
export function practicaDeTrabalenguas(texto: string, idConsejo: string, traduccion?: string): Practica {
  const consejo = SONIDOS.find((s) => idConsejoSonido(s.id) === idConsejo)?.consejo
  return {
    id: idConsejo,
    tipo: 'trabalenguas',
    titulo: texto,
    frases: [texto],
    consejo,
    ...(traduccion && { traducciones: { [texto]: traduccion } }),
  }
}

export const TRABALENGUAS_POR_TANDA = 3

/** Una tanda de los de un tema: primero los que todavía no dijo. */
export function tandaDeTrabalenguas(titulo: string, lista: readonly TrabalenguasNuevo[], vistas: readonly string[]): Practica {
  const elegidos = elegir(lista, [], TRABALENGUAS_POR_TANDA, vistas, (t) => t.texto)
  return {
    id: `de-${titulo}`,
    tipo: 'trabalenguas',
    titulo,
    frases: elegidos.map((t) => t.texto),
    deFrase: Object.fromEntries(elegidos.map((t) => [t.texto, practicaDeTrabalenguas(t.texto, idConsejoSonido(t.sonido), t.traduccion)])),
  }
}

const esFijo = (p: Practica) => PRACTICAS_TRABALENGUAS.some((f) => f.id === p.id)

/** Con qué nombre se guarda en el cuaderno: la palabra; si es un trabalenguas fijo, su id; si es de un tema, tal cual. */
export const claveDeFrase = (p: Practica, frase: string) => (p.tipo === 'sonido' ? frase.toLowerCase() : esFijo(p) ? p.id : frase)

/** Al revés: qué hay que decir para repasar algo que quedó en el cuaderno. */
export function practicaDelCuaderno(clave: string, practicaId: string): { practica: Practica; frase: string } | undefined {
  // Lo de un tema se guarda entero: se puede repasar aunque la tarea ya no esté.
  if (practicaId === ID_DEL_TEMA) return { practica: { id: ID_DEL_TEMA, tipo: 'tema', titulo: '', frases: [clave] }, frase: clave }
  const practica = [...SONIDOS.map(practicaDeSonido), ...PRACTICAS_TRABALENGUAS].find((p) => p.id === practicaId)
  const frase = practica?.frases.find((f) => claveDeFrase(practica, f) === clave)
  // Un trabalenguas de un tema se guarda entero, con el consejo de su sonido.
  if (practica?.tipo === 'sonido' && !frase && clave.includes(' ')) return { practica: practicaDeTrabalenguas(clave, practicaId), frase: clave }
  return practica && frase ? { practica, frase } : undefined
}
