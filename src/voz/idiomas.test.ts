import { describe, expect, it } from 'vitest'
import { TEMAS, type TemaDeUnidad } from '@/contenido'
import { clipsExplicacion, separarIdiomas } from './idiomas'

/** El inglés entre corchetes, para leer de un vistazo qué suena con cada voz. */
const ver = (texto: string, tema?: TemaDeUnidad) =>
  separarIdiomas(texto, tema)
    .map((t) => (t.idioma === 'en' ? `[${t.texto}]` : t.texto))
    .join(' ')

describe('separar el inglés del castellano', () => {
  it.each([
    ['Con he, she o it el verbo lleva una s.', 'Con [he, she] o [it] el verbo lleva una s.'],
    ['Mirá: I get up early, pero Katy gets up early.', 'Mirá: [I get up early,] pero [Katy gets up early.]'],
    ["Para negar usás don't o doesn't antes del verbo.", "Para negar usás [don't] o [doesn't] antes del verbo."],
    ['Pip es uno solo, o sea he.', 'Pip es uno solo, o sea [he.]'],
    ['¿Qué forma va con she?', '¿Qué forma va con [she?]'],
    ['Después va am/is/are.', 'Después va [am, is, are.]'],
    ["Para contestar: No, I don't.", "Para contestar: [No, I don't.]"],
    ['Le ponen s, como en "The dogs are nice".', 'Le ponen s, como en [The dogs are nice.]'],
  ])('%s', (texto, esperado) => expect(ver(texto)).toBe(esperado))

  it.each([
    'Katy come pan y no me dice nada.',
    'Bruno es uno solo. ¿El verbo cambia?',
    'No repetís la acción.',
    'En castellano la pregunta es solo con el tono.',
  ])('todo castellano: %s', (texto) => expect(separarIdiomas(texto)).toEqual([{ idioma: 'es', texto }]))

  it('reconoce el vocabulario de la tarea, que la app no conocía', () => {
    const texto = 'El orden es: I take a shower in the evening. Y con Katy: she brushes her teeth.'
    const base = TEMAS[0]
    const tema: TemaDeUnidad = { ...base, vocabulario: [...base.vocabulario, 'take a shower', 'brush my teeth', 'in the evening'] }
    expect(ver(texto, tema)).toBe('El orden es: [I take a shower in the evening.] Y con Katy: [she brushes her teeth.]')
  })

  it('no pierde ninguna palabra de las explicaciones preparadas', () => {
    const palabras = (t: string) => t.match(/[\p{L}\p{N}]+/gu)
    for (const t of TEMAS)
      for (const texto of [t.regla, t.analogia, t.trampaDelEspanol, ...t.partes.map((p) => p.explicacion)])
        expect(
          palabras(
            separarIdiomas(texto)
              .map((x) => x.texto)
              .join(' '),
          ),
        ).toEqual(palabras(texto))
  })
})

describe('los audios de una explicación', () => {
  it('si está grabada, usa la grabación entera', () => {
    const clips = clipsExplicacion('regla-to-be', TEMAS[0].regla, TEMAS[0])
    expect(clips).toHaveLength(1)
    expect(clips[0].archivo).toBeDefined()
  })

  it('si no, cada parte con su voz, y la nativa grabada cuando la hay', () => {
    const clips = clipsExplicacion('regla-nueva', 'Con she el verbo cambia.')
    expect(clips.map((c) => c.idioma)).toEqual(['es', 'en', 'es'])
    expect(clips[1].archivo).toMatch(/\.mp3$/)
  })

  it('una lista suena con una grabación por palabra; si falta alguna, no mezcla voces', () => {
    const lista = clipsExplicacion('regla-nueva', "Con he, she o it va doesn't.")
    expect(lista.map((c) => c.archivo?.split('/').at(-1) ?? c.texto)).toEqual(['Con', 'he.mp3', 'she.mp3', 'o', 'it.mp3', 'va', 'doesn-t.mp3'])
    const conFalta = clipsExplicacion('regla-nueva', 'Mirá: he, she watches.')
    expect(conFalta.slice(1)).toEqual([{ texto: 'he, she watches.', idioma: 'en' }])
  })
})
