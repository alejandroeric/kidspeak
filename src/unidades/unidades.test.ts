import { describe, expect, it } from 'vitest'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba.ts'
import { medidas } from './comprimir'
import { deFila } from './servicio'

describe('comprimir', () => {
  it('deja el lado mayor en 1600 px sin deformar ni agrandar', () => {
    expect(medidas(4000, 3000)).toEqual({ ancho: 1600, alto: 1200 })
    expect(medidas(1080, 2400)).toEqual({ ancho: 720, alto: 1600 })
    expect(medidas(800, 600)).toEqual({ ancho: 800, alto: 600 })
  })
})

describe('unidades guardadas', () => {
  const fila = { id: 'u1', tema: 'can', nivel: 'preA1', texto_extraido: 'texto', creado_en: '2026-12-15T10:00:00Z' }
  it('lee una unidad generada válida y descarta una rota', () => {
    expect(deFila({ ...fila, origen: 'generado', unidad: unidadDePrueba() })?.unidad?.tema.id).toBe('can')
    expect(deFila({ ...fila, origen: 'generado', unidad: { tema: {} } })).toBeNull()
  })
  it('una preparada no necesita unidad: la Misión sale del contenido de la app', () => {
    expect(deFila({ ...fila, origen: 'preparado', unidad: {} })).toMatchObject({ id: 'u1', tema: 'can', origen: 'preparado', textoExtraido: 'texto' })
  })
})
