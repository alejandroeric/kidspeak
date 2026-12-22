import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EJERCICIOS, TEMAS } from '@/contenido'
import { oracionCompleta } from '@/mision/mision'
import { palabrasSueltas } from '@/juegos/datosJuegos'
import { armarMision } from '@/mision/mision'
import { practicaDelTema } from '@/pronunciacion/delTema'
import { ANIMOS, archivosDelCatalogo, claveDeTexto, clipExplicacion, clipIngles, clipsDeKaty, existeFraseDeKaty, FESTEJOS, turnar, versionesDe } from './catalogo'

describe('catálogo de audios', () => {
  it('arma la clave igual que el script que grabó los audios', () => {
    expect(claveDeTexto("Today we're learning Verb To Be.")).toBe('today-we-re-learning-verb-to-be')
    expect(claveDeTexto('¿Qué tal?')).toBe('que-tal')
  })

  it('Katy habla en el idioma elegido; con "las dos", primero inglés', () => {
    expect(clipsDeKaty('casi', 'es').map((c) => c.texto)).toEqual(['Casi. Probá otra vez.'])
    expect(clipsDeKaty('casi', 'en').map((c) => c.texto)).toEqual(['Almost! Try again.'])
    expect(clipsDeKaty('casi', 'ambos').map((c) => c.idioma)).toEqual(['en', 'es'])
    expect(clipsDeKaty('no-existe', 'ambos')).toEqual([])
  })

  it('turna las versiones de una frase: no repite hasta decirlas todas, y guarda por cuál va', () => {
    const versiones = versionesDe('casi')
    expect(versiones).toEqual(['casi', 'casi-2', 'casi-3', 'casi-4', 'casi-5'])
    expect(versionesDe('otra-forma')).toEqual(['otra-forma'])
    const dichas = versiones.map(() => turnar('prueba', versiones))
    expect(dichas).toEqual(versiones)
    expect(turnar('prueba', versiones)).toBe('casi')
    expect(JSON.parse(localStorage.getItem('ea-turnos-katy')!).prueba).toBe(1)
  })

  it('si un texto cambió, no usa el audio viejo: queda la voz de la compu', () => {
    expect(clipExplicacion('regla-to-be', 'Otro texto').archivo).toBeUndefined()
    expect(clipIngles('A sentence nobody recorded.').archivo).toBeUndefined()
  })

  it('una palabra suelta encuentra su audio aunque se haya grabado con mayúscula y punto; una pregunta no', () => {
    expect(clipIngles('under')).toMatchObject({ texto: 'under', archivo: 'audio/ingles/en/under.mp3' })
    expect(clipIngles('under?').archivo).toBeUndefined()
  })

  it('todos los archivos que nombra el catálogo existen', () => {
    const faltan = archivosDelCatalogo().filter((a) => !existsSync(join('public', a)))
    expect(faltan).toEqual([])
  })

  it('las frases que usa la app están grabadas', () => {
    const usadas = [
      ...FESTEJOS,
      ...ANIMOS,
      ...['explora', 'mira', 'practica', 'repaso', 'proba', 'tarea'].map((t) => `estacion-${t}`),
      ...['consigna-completar', 'consigna-ordenar', 'consigna-error'],
      ...['bien-primera', 'casi', 'casi-sola', 'ayuda-pista', 'otra-forma'],
    ]
    expect(usadas.filter((id) => !existeFraseDeKaty(id))).toEqual([])
  })
})

// Si se cambia una explicación, una pista o un ejemplo, este test avisa qué audio hay que regenerar
// con scripts/katy-voz (o se acepta que esa frase suene con la voz de la compu).
describe('los audios siguen coincidiendo con el contenido', () => {
  it('las explicaciones de Katy', () => {
    const viejos = [
      ...TEMAS.flatMap((t) => [
        clipExplicacion(`regla-${t.id}`, t.regla),
        clipExplicacion(`analogia-${t.id}`, t.analogia),
        ...t.partes.map((p) => clipExplicacion(`explica-${t.id}-${p.id}`, p.explicacion)),
      ]),
      // Las pistas de los ejercicios no: desde las pistas en dos escalones las lee la voz de la compu.
    ].filter((c) => !c.archivo)
    expect(viejos.map((c) => c.texto)).toEqual([])
  })

  it('las palabras y frases de los temas fijos para "Practicá cómo suena"', () => {
    const misiones = TEMAS.map((t) => armarMision(t.id))
    const vistas: string[] = []
    for (let i = 0; i < 80; i++) vistas.push(...misiones.flatMap((m) => practicaDelTema('x', [m], vistas).frases))
    const textos = [...new Set([...vistas, ...palabrasSueltas(misiones)])]
    expect(textos.length).toBeGreaterThan(100)
    expect(textos.filter((t) => !clipIngles(t).archivo)).toEqual([])
  })

  it('los ejemplos y las oraciones en inglés', () => {
    const textos = [...TEMAS.flatMap((t) => t.partes.flatMap((p) => p.ejemplos.map((e) => e.en))), ...EJERCICIOS.map(oracionCompleta)]
    expect(textos.filter((t) => !clipIngles(t).archivo)).toEqual([])
  })
})
