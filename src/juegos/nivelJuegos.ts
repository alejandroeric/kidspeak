import type { IdJuego } from './datosJuegos'

// En qué nivel va cada juego, por tema y en esta compu: un tema nuevo arranca en el nivel 1 porque
// trae palabras nuevas. Sube cuando termina la partida bien (con un error como mucho); nunca baja.

export type Nivel = 1 | 2 | 3
export const NIVEL_MAXIMO: Nivel = 3
/** Cuántos errores se permiten en una partida para subir de nivel. */
export const ERRORES_PARA_SUBIR = 1

const clave = (perfilId: string) => `ea-niveles-juegos-${perfilId}`
const id = (tema: string, juego: IdJuego) => `${tema}:${juego}`

function leerTodos(perfilId: string): Record<string, number> {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(clave(perfilId)) ?? '{}')
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? (datos as Record<string, number>) : {}
  } catch {
    return {}
  }
}

export function leerNivel(perfilId: string, tema: string, juego: IdJuego): Nivel {
  const n = leerTodos(perfilId)[id(tema, juego)]
  return n === 2 || n === 3 ? n : 1
}

/** Anota cómo le fue y devuelve el nivel de la próxima partida. */
export function anotarPartida(perfilId: string, tema: string, juego: IdJuego, errores: number): Nivel {
  const actual = leerNivel(perfilId, tema, juego)
  if (errores > ERRORES_PARA_SUBIR || actual === NIVEL_MAXIMO) return actual
  const nuevo = (actual + 1) as Nivel
  localStorage.setItem(clave(perfilId), JSON.stringify({ ...leerTodos(perfilId), [id(tema, juego)]: nuevo }))
  return nuevo
}
