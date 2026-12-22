import { describe, expect, it } from 'vitest'
import { clipExplicacion, clipIngles } from '@/voz/catalogo'
import { SONIDOS } from '../../supabase/functions/_shared/curriculo/index.ts'
import { claveDeFrase, idConsejoSonido, practicaDelCuaderno, PRACTICAS_TRABALENGUAS, practicasDeSonidos } from './practicas'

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
      expect(clipExplicacion(p.id, p.consejo!).archivo, p.id).toBeDefined()
      for (const f of p.frases) expect(clipIngles(f).archivo, f).toBeDefined()
    }
  })

  it('todo lo que se practica se puede guardar en el cuaderno y volver a encontrar', () => {
    for (const sonido of SONIDOS)
      for (const frase of sonido.ejemplos) {
        const vuelta = practicaDelCuaderno(frase.toLowerCase(), idConsejoSonido(sonido.id))
        expect(vuelta?.frase, frase).toBe(frase)
      }
    for (const p of PRACTICAS_TRABALENGUAS) {
      const clave = claveDeFrase(p, p.frases[0])
      expect(clave.length).toBeLessThanOrEqual(60) // lo que acepta la base
      expect(practicaDelCuaderno(clave, p.id)).toEqual({ practica: p, frase: p.titulo })
    }
    // Lo de un tema vuelve tal cual, con sus mayúsculas, aunque la tarea ya no esté.
    expect(practicaDelCuaderno('She is my friend.', 'del-tema')?.frase).toBe('She is my friend.')
    expect(practicaDelCuaderno('this', 'no-existe')).toBeUndefined()
  })
})
