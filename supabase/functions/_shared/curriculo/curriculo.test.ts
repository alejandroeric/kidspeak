import { describe, expect, it } from 'vitest'
import { ID_TEMA, TEMAS } from '../../../../src/contenido'
import { ordenDeEstudio } from '../../../../src/contenido/grafo'
import { MAPA, PEDAGOGIA_BASE, SONIDOS } from './index.ts'

const ids = MAPA.map((t) => t.id)
const nivelNumero = { preA1: 0, A1: 1, A2: 2, B1: 3 } as const

describe('mapa del programa', () => {
  it('no repite temas y cubre los tres niveles de Cambridge', () => {
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(MAPA.map((t) => t.nivel))).toEqual(new Set(['preA1', 'A1', 'A2']))
    expect(MAPA.length).toBeGreaterThanOrEqual(25)
  })

  it('los prerrequisitos existen y no hay ciclos', () => {
    for (const t of MAPA) for (const p of t.prerrequisitos) expect(ids, `${t.id} → ${p}`).toContain(p)
    // Reusa el orden de estudio del contenido: tira error si hay un ciclo.
    expect(() => ordenDeEstudio(MAPA as never)).not.toThrow()
  })

  it('ningún tema pide antes uno de un nivel más alto', () => {
    for (const t of MAPA)
      for (const p of t.prerrequisitos) {
        const previo = MAPA.find((x) => x.id === p)!
        expect(nivelNumero[previo.nivel], `${t.id} pide ${p}`).toBeLessThanOrEqual(nivelNumero[t.nivel])
      }
  })

  it('los 6 temas con contenido revisado están en el mapa, marcados y con el mismo nivel', () => {
    for (const id of ID_TEMA.options) {
      const enMapa = MAPA.find((t) => t.id === id)
      const preparado = TEMAS.find((t) => t.id === id)!
      expect(enMapa, id).toBeDefined()
      expect(enMapa!.preparado, id).toBe(true)
      expect(enMapa!.nivel, id).toBe(preparado.nivel)
    }
    expect(MAPA.filter((t) => t.preparado)).toHaveLength(ID_TEMA.options.length)
  })

  it('los sonidos de cada tema existen', () => {
    const sonidos = SONIDOS.map((s) => s.id)
    for (const t of MAPA) for (const s of t.sonidos) expect(sonidos, `${t.id} → ${s}`).toContain(s)
  })
})

describe('pedagogía', () => {
  it('la escalera de ayudas va en orden, de la pista a la respuesta', () => {
    const ordenes = PEDAGOGIA_BASE.escalera.map((e) => e.orden)
    expect(ordenes).toEqual([...ordenes].sort((a, b) => a - b))
    expect(PEDAGOGIA_BASE.escalera[0].id).toBe('pista')
    expect(PEDAGOGIA_BASE.escalera.at(-1)!.id).toBe('modelo-y-repetir')
  })

  it('cada tipo de error empieza por un escalón que existe', () => {
    const escalones = PEDAGOGIA_BASE.escalera.map((e) => e.id)
    for (const e of PEDAGOGIA_BASE.tiposDeError) expect(escalones, e.id).toContain(e.empezarPor)
  })
})
