import { describe, expect, it } from 'vitest'
import { TEMAS } from '@/contenido'
import { armarMision, armarMisionDeUnidad } from '@/mision/mision'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba.ts'
import { practicaDelTema } from './delTema'
import { claveDeFrase } from './practicas'

describe('palabras y frases de un tema', () => {
  it.each(TEMAS.map((t) => t.id))('%s: tres tandas de 4 palabras y 2 frases sin repetir, con traducción y que entran en el cuaderno', (id) => {
    const dichas: string[] = []
    for (let i = 0; i < 3; i++) {
      const p = practicaDelTema('x', [armarMision(id)], dichas)
      expect(p.frases.map((f) => f.includes(' '))).toEqual([false, false, false, false, true, true])
      for (const f of p.frases) {
        expect(p.traducciones?.[f], f).toBeTruthy()
        expect(claveDeFrase(p, f).length).toBeLessThanOrEqual(60)
        expect(dichas, f).not.toContain(f)
      }
      dichas.push(...p.frases)
    }
  })

  it('cuando ya dijo todo, vuelve a lo de hace más tiempo', () => {
    const m = [armarMision('can')]
    const dichas: string[] = []
    for (let i = 0; i < 40; i++) dichas.push(...practicaDelTema('x', m, dichas).frases.filter((f) => !dichas.includes(f)))
    expect(practicaDelTema('x', m, dichas).frases[0]).toBe(dichas.find((d) => !d.includes(' ')))
  })

  it('los nombres de los personajes no son palabras para practicar', () => {
    const m = armarMision('can')
    const glosario = [...m.cuento!.glosario.slice(0, 1), { en: 'dan', es: 'Dan' }, { en: 'picnic', es: 'picnic' }]
    const p = practicaDelTema('x', [{ ...m, cuento: { ...m.cuento!, glosario } }], [])
    expect(p.frases).not.toContain('dan')
    expect(p.frases).toContain('picnic')
  })

  it('una tarea sin cuento igual tiene qué decir', () => {
    const u = unidadDePrueba()
    delete u.cuento
    const p = practicaDelTema('x', [armarMisionDeUnidad(u)], [])
    expect(p.frases.filter((f) => !f.includes(' ')).length).toBeGreaterThan(0)
    expect(p.frases.filter((f) => f.includes(' '))).toHaveLength(2)
  })
})
