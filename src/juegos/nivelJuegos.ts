import type { IdJuego } from './datosJuegos'

// En qué nivel va cada juego, por tema y en esta compu: un tema nuevo arranca en el nivel 1 porque
// trae palabras nuevas. Sube cuando termina la partida bien (con un error como mucho); nunca baja.
// Memoria sube siempre que junta todas las parejas: al principio hay que adivinar dónde están, y eso no es un error.
// También se guarda qué salió hace poco, para que la próxima partida traiga otras palabras y oraciones.

export type Nivel = 1 | 2 | 3
export const NIVEL_MAXIMO: Nivel = 3
/** Cuántos errores se permiten en una partida para subir de nivel. */
export const ERRORES_PARA_SUBIR = 1

const clave = (perfilId: string) => `ea-niveles-juegos-${perfilId}`
/** 'decir' no es un juego: son las palabras y frases de "Practicá cómo suena", que tampoco se repiten enseguida. */
type ConVistas = IdJuego | 'decir'
const id = (tema: string, juego: ConVistas) => `${tema}:${juego}`

function leerObjeto<T>(lugar: string): Record<string, T> {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(lugar) ?? '{}')
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? (datos as Record<string, T>) : {}
  } catch {
    return {}
  }
}
const leerTodos = (perfilId: string) => leerObjeto<number>(clave(perfilId))

const claveVistas = (perfilId: string) => `ea-juegos-vistas-${perfilId}`
/** Cuánto se recuerda de cada juego y tema: unas cuantas partidas. */
const VISTAS_MAXIMAS = 120

/** Lo que ya salió en este juego con este tema, de lo más viejo a lo más nuevo. */
export function leerVistas(perfilId: string, tema: string, juego: ConVistas): string[] {
  const lista = leerObjeto<unknown>(claveVistas(perfilId))[id(tema, juego)]
  return Array.isArray(lista) ? lista.filter((x) => typeof x === 'string') : []
}

export function anotarVistas(perfilId: string, tema: string, juego: ConVistas, nuevas: readonly string[]): void {
  const lista = [...leerVistas(perfilId, tema, juego).filter((v) => !nuevas.includes(v)), ...nuevas].slice(-VISTAS_MAXIMAS)
  localStorage.setItem(claveVistas(perfilId), JSON.stringify({ ...leerObjeto(claveVistas(perfilId)), [id(tema, juego)]: lista }))
}

export function leerNivel(perfilId: string, tema: string, juego: IdJuego): Nivel {
  const n = leerTodos(perfilId)[id(tema, juego)]
  return n === 2 || n === 3 ? n : 1
}

/** Anota cómo le fue y devuelve el nivel de la próxima partida. */
export function anotarPartida(perfilId: string, tema: string, juego: IdJuego, errores: number): Nivel {
  const actual = leerNivel(perfilId, tema, juego)
  if ((juego !== 'memoria' && errores > ERRORES_PARA_SUBIR) || actual === NIVEL_MAXIMO) return actual
  const nuevo = (actual + 1) as Nivel
  localStorage.setItem(clave(perfilId), JSON.stringify({ ...leerTodos(perfilId), [id(tema, juego)]: nuevo }))
  return nuevo
}
