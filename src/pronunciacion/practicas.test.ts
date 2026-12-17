import { describe, expect, it } from 'vitest'
import { clipExplicacion, clipIngles } from '@/voz/catalogo'
import { PRACTICAS_TRABALENGUAS, practicasDeSonidos } from './practicas'

describe('qué se practica', () => {
  it('los sonidos salen de los temas trabajados, sin repetir y sin inventar', () => {
    expect(practicasDeSonidos(['to-be']).map((p) => p.id)).toEqual(['consejo-th-sonora', 'consejo-finales'])
    const dos = practicasDeSonidos(['to-be', 'to-be', 'tema-que-no-existe'])
    expect(dos.map((p) => p.id)).toEqual(['consejo-th-sonora', 'consejo-finales'])
    expect(practicasDeSonidos([])).toEqual([])
  })

  it('cada consejo tiene la voz grabada de Katy y cada palabra o trabalenguas su audio en inglés', () => {
    const todas = [...practicasDeSonidos(['to-be', 'can', 'have-got', 'plurales', 'preposiciones', 'present-simple']), ...PRACTICAS_TRABALENGUAS]
    expect(todas.length).toBeGreaterThan(5)
    for (const p of todas) {
      expect(clipExplicacion(p.id, p.consejo).archivo, p.id).toBeDefined()
      for (const f of p.frases) expect(clipIngles(f).archivo, f).toBeDefined()
    }
  })
})
