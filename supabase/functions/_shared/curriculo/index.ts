import { z } from 'zod'
import { PEDAGOGIA, SONIDO, TEMA_MAPA, type TemaMapa } from './esquema.ts'
import mapa from './mapa.json' with { type: 'json' }
import pedagogia from './pedagogia.json' with { type: 'json' }
import sonidos from './sonidos.json' with { type: 'json' }

// Carga y valida la base pedagógica. Si un archivo no cumple el esquema, falla al importar.

export const MAPA = z.array(TEMA_MAPA).parse(mapa)
export const SONIDOS = z.array(SONIDO).parse(sonidos)
export const PEDAGOGIA_BASE = PEDAGOGIA.parse(pedagogia)

export * from './esquema.ts'

/**
 * El tema preparado más cercano: el mismo si está preparado; si no, el prerrequisito preparado más
 * próximo (recorriendo el mapa a lo ancho). Con incluirse = false, nunca devuelve el tema mismo.
 */
export function temaPreparadoCercano(id: string, mapa: readonly TemaMapa[] = MAPA, incluirse = true): string | undefined {
  const visitados = new Set<string>()
  const cola = [id]
  while (cola.length) {
    const actual = cola.shift()!
    if (visitados.has(actual)) continue
    visitados.add(actual)
    const t = mapa.find((m) => m.id === actual)
    if (!t) continue
    if (t.preparado && (incluirse || actual !== id)) return t.id
    cola.push(...t.prerrequisitos)
  }
  return undefined
}
