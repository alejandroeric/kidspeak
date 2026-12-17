import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba.ts'
import { medidas } from './comprimir'
import { comoRespuesta, crearServicioUnidades, deFila, enDosTandas, ESPERA_MAXIMA_MS } from './servicio'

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

describe('lo que contesta el servidor', () => {
  const lista = { estado: 'lista', unidadId: 'u1', tema: 'can', nivel: 'preA1', origen: 'generado', unidad: unidadDePrueba() }

  it('usa una respuesta con la forma correcta', () => {
    expect(comoRespuesta(lista)).toBe(lista)
    expect(comoRespuesta({ estado: 'tope' })).toEqual({ estado: 'tope' })
  })

  it('si vino vacía, con otra forma o una generada sin unidad, es "Algo salió mal" (no rompe la pantalla)', () => {
    const error = { estado: 'error', motivo: 'otro' }
    expect(comoRespuesta(null)).toEqual(error)
    expect(comoRespuesta('<html>')).toEqual(error)
    expect(comoRespuesta({ estado: 'rarisimo' })).toEqual(error)
    expect(comoRespuesta({ ...lista, unidad: undefined })).toEqual(error)
    expect(comoRespuesta({ ...lista, nivel: 'C2' })).toEqual(error)
  })

  const servicioCon = (invoke: (...a: unknown[]) => unknown) => {
    const cliente = { functions: { invoke: vi.fn(invoke) } } as unknown as SupabaseClient
    return { srv: crearServicioUnidades(cliente), invoke: cliente.functions.invoke as ReturnType<typeof vi.fn> }
  }
  const carga = { perfilId: 'p1', imagenesBase64: [], texto: 'tarea' }

  it('espera como mucho lo que dura la función, y distingue "tardó" de "sin internet"', async () => {
    const corte = servicioCon(async () => ({ data: null, error: new FunctionsFetchError(new DOMException('cortado', 'AbortError')) }))
    expect(await corte.srv.armar(carga)).toEqual({ estado: 'tardo' })
    expect(corte.invoke).toHaveBeenCalledWith('armar-unidad', { body: carga, timeout: ESPERA_MAXIMA_MS })
    const sinRed = servicioCon(async () => ({ data: null, error: new FunctionsFetchError(new TypeError('Failed to fetch')) }))
    expect(await sinRed.srv.armar(carga)).toEqual({ estado: 'sin-conexion' })
    const caido = servicioCon(async () => ({ data: null, error: new FunctionsHttpError(new Response('', { status: 504 })) }))
    expect(await caido.srv.cambiarNivel('u1', 'A1')).toEqual({ estado: 'error', motivo: 'otro' })
    const roto = servicioCon(async () => Promise.reject(new Error('x')))
    expect(await roto.srv.armar(carga)).toEqual({ estado: 'error', motivo: 'otro' })
  })
})

describe('enDosTandas', () => {
  it('si la primera tanda queda a medias, avisa y pide otra vez; si sigue a medias, es un error', async () => {
    const aviso = vi.fn()
    const respuestas = [{ estado: 'a-medias' as const }, { estado: 'tope' as const }]
    expect(await enDosTandas(async () => respuestas.shift()!, aviso)).toEqual({ estado: 'tope' })
    expect(aviso).toHaveBeenCalledTimes(1)
    expect(await enDosTandas(async () => ({ estado: 'a-medias' }))).toEqual({ estado: 'error', motivo: 'otro' })
  })
})
