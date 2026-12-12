import { describe, expect, it } from 'vitest'
import { posiciones, rutaSuave } from './geometria'

describe('posiciones', () => {
  it('reparte las estaciones a lo ancho y alterna arriba y abajo', () => {
    const { horizontal } = posiciones(5)
    expect(horizontal.map((p) => p.x)).toEqual([10, 30, 50, 70, 90])
    expect(horizontal.map((p) => p.y)).toEqual([34, 66, 34, 66, 34])
  })

  it('en vertical avanza hacia abajo y alterna de lado', () => {
    const { vertical } = posiciones(2)
    expect(vertical).toEqual([
      { x: 34, y: 25 },
      { x: 66, y: 75 },
    ])
  })

  it('sin estaciones no hay puntos ni trazo', () => {
    expect(posiciones(0).horizontal).toEqual([])
    expect(rutaSuave([], 'x')).toBe('')
  })
})

describe('rutaSuave', () => {
  it('une todas las estaciones con curvas', () => {
    const { horizontal } = posiciones(3)
    const d = rutaSuave(horizontal, 'x')
    expect(d.startsWith('M ')).toBe(true)
    expect(d.match(/C /g)).toHaveLength(2)
  })
})
