import { describe, expect, it } from 'vitest'
import { anotarQueSirvio, ayudaPreferida, type AyudaQueSirve } from './ayudasQueSirven'

describe('ayudas que le sirven', () => {
  it('cuenta cuántas veces sirvió cada ayuda', () => {
    const a = anotarQueSirvio([], 'p1', 'to-be', 'orden', 'bloques-color')
    expect(a.veces).toBe(1)
    expect(anotarQueSirvio([a], 'p1', 'to-be', 'orden', 'bloques-color').veces).toBe(2)
  })

  it('prefiere la que más le sirvió en ese tema y error; si no hay, la de ese error en otro tema', () => {
    const items: AyudaQueSirve[] = [
      { ...anotarQueSirvio([], 'p1', 'to-be', 'orden', 'bloques-color'), veces: 1 },
      { ...anotarQueSirvio([], 'p1', 'to-be', 'orden', 'paso-a-paso'), veces: 3 },
      { ...anotarQueSirvio([], 'p1', 'can', 'ortografia', 'regla-simple'), veces: 2 },
    ]
    expect(ayudaPreferida(items, 'to-be', 'orden')).toBe('paso-a-paso')
    expect(ayudaPreferida(items, 'plurales', 'ortografia')).toBe('regla-simple')
    expect(ayudaPreferida(items, 'plurales', 'general')).toBeUndefined()
  })
})
