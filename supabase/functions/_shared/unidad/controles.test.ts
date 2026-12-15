import { describe, expect, it } from 'vitest'
import { MAPA } from '../curriculo/index.ts'
import { controlarUnidad, pistaRegalaRespuesta } from './controles.ts'
import { unidadDePrueba } from './deprueba.ts'

const ctx = { mapa: MAPA, temaEsperado: 'can', oracionesDeLaTarea: [] as string[] }

function problemasDe(datos: unknown, contexto = ctx): string[] {
  const r = controlarUnidad(datos, contexto)
  return r.ok ? [] : r.problemas
}

describe('controlarUnidad', () => {
  it('una unidad correcta pasa entera', () => {
    const r = controlarUnidad(unidadDePrueba(), ctx)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.descartados).toEqual([])
  })

  it('una salida que no tiene la forma de una unidad no pasa', () => {
    expect(problemasDe({ tema: 'can' }).length).toBeGreaterThan(0)
    expect(problemasDe('no es json')).not.toEqual([])
  })

  it('un ejercicio sin respuesta entre sus opciones no pasa el esquema', () => {
    const u = unidadDePrueba()
    const e = u.ejercicios.find((x) => x.tipo === 'completar')!
    if (e.tipo === 'completar') e.opciones = ['jumps', 'to jump']
    expect(problemasDe(u).join(' ')).toMatch(/opciones/)
  })

  it('descarta el ejercicio cuya pista regala la respuesta y avisa si faltan', () => {
    const u = unidadDePrueba()
    const completar = u.ejercicios.filter((x) => x.tipo === 'completar')
    completar[0].pista = 'La respuesta es swim.'
    completar[1].pista = 'Poné can’t... o mejor: cannot.'
    expect(pistaRegalaRespuesta(completar[0])).toBe(true)
    const problemas = problemasDe(u)
    expect(problemas.join(' ')).toMatch(/Faltan ejercicios válidos de tipo "completar"/)
    expect(problemas.join(' ')).toMatch(/la pista regala la respuesta/)
  })

  it('si sobran ejercicios, descarta el malo y la unidad sigue', () => {
    const u = unidadDePrueba()
    const ordenar = u.ejercicios.find((x) => x.tipo === 'ordenar')!
    ordenar.pista = `Queda así: ${ordenar.tipo === 'ordenar' ? ordenar.bloques.map((b) => b.texto).join(' ') : ''}`
    const r = controlarUnidad(u, ctx)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.descartados).toEqual([`${ordenar.id}: la pista regala la respuesta`])
      expect(r.unidad.ejercicios.map((e) => e.id)).not.toContain(ordenar.id)
    }
  })

  it('frena un tema que no está en el mapa o con otro nivel', () => {
    const inventado = unidadDePrueba()
    inventado.tema.id = 'tema-inventado'
    expect(problemasDe(inventado, { ...ctx, temaEsperado: 'tema-inventado' }).join(' ')).toMatch(/no está en el mapa/)

    const otroNivel = unidadDePrueba()
    otroNivel.tema.nivel = 'A2'
    expect(problemasDe(otroNivel).join(' ')).toMatch(/El nivel de "can" es preA1/)
  })

  it('frena una unidad de otro tema que el leído en la tarea', () => {
    expect(problemasDe(unidadDePrueba(), { ...ctx, temaEsperado: 'to-be' }).join(' ')).toMatch(/tiene que ser del tema "to-be"/)
  })

  it('descarta los ejercicios que copian una oración de la tarea', () => {
    const u = unidadDePrueba()
    const tarea = ['penguins CAN swim very well!']
    const r = controlarUnidad(u, { ...ctx, oracionesDeLaTarea: tarea })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.descartados).toEqual(['cn-c1: copia una oración de la tarea'])
  })

  it('frena palabras no aptas para chicos', () => {
    const u = unidadDePrueba()
    u.tema.analogia = 'Can es como una pistola de agua que siempre funciona.'
    expect(problemasDe(u).join(' ')).toMatch(/"pistola", que no es apta/)
  })
})
