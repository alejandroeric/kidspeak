import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { EJERCICIOS } from '@/contenido'
import { ayudasParaElServidor, crearPedirAyudaNueva } from './servicioAyuda'

const clienteQue = (invoke: (...a: unknown[]) => unknown) => ({ functions: { invoke: vi.fn(invoke) } }) as unknown as SupabaseClient
const e = EJERCICIOS[0]

describe('pedir una ayuda nueva', () => {
  it('devuelve la ayuda que ya controló el servidor', async () => {
    const cliente = clienteQue(async () => ({
      data: { estado: 'lista', ayuda: { texto: 'Pensalo como un tren.', ejemplo: { en: 'I am happy.', es: 'Estoy feliz.', clave: [] } } },
      error: null,
    }))
    const ayuda = await crearPedirAyudaNueva(cliente)(e, ['una'])
    expect(ayuda).toEqual({ escalon: 'ia', texto: 'Pensalo como un tren.', ejemplo: { en: 'I am happy.', es: 'Estoy feliz.' } })
    // Con tiempo máximo: Katy no se queda pensando para siempre.
    expect(cliente.functions.invoke).toHaveBeenCalledWith('ayuda-nueva', { body: { ejercicio: e, ayudasDadas: ['una'] }, timeout: 20_000 })
  })

  it('tope, sin ayuda válida o sin internet: null (Katy sugiere el tema previo)', async () => {
    expect(await crearPedirAyudaNueva(clienteQue(async () => ({ data: { estado: 'tope' }, error: null })))(e, [])).toBeNull()
    expect(await crearPedirAyudaNueva(clienteQue(async () => ({ data: null, error: new Error('x') })))(e, [])).toBeNull()
    expect(await crearPedirAyudaNueva(clienteQue(async () => Promise.reject(new Error('sin red'))))(e, [])).toBeNull()
    expect(await crearPedirAyudaNueva(clienteQue(async () => ({ data: { estado: 'lista', ayuda: {} }, error: null })))(e, [])).toBeNull()
  })

  it('respeta los límites del servidor', () => {
    const muchas = Array.from({ length: 14 }, (_, i) => `${i}`.padEnd(500, 'x'))
    const enviadas = ayudasParaElServidor(muchas)
    expect(enviadas).toHaveLength(10)
    expect(enviadas.every((t) => t.length === 400)).toBe(true)
  })
})
