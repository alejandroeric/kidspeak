import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba.ts'
import { BASE_EXTRA } from '../../supabase/functions/_shared/unidad/extra.ts'
import { armarMision, armarMisionDeUnidad } from '@/mision/mision'
import { extraDe, faltaPedir, listarExtras, pedirExtra, type ExtraGuardado } from './extra'

const u = unidadDePrueba()
const lleno = { ejercicios: u.ejercicios, preguntas: [u.cuento!.preguntas] }
const extra = (cambios: Partial<ExtraGuardado> = {}): ExtraGuardado => ({
  id: 'x1',
  unidadId: null,
  tema: 'can',
  intentos: 1,
  material: lleno,
  ...cambios,
})

const conInvoke = (respuesta: () => Promise<unknown>) => {
  const invoke = vi.fn((..._a: unknown[]) => respuesta())
  return { invoke, cliente: { functions: { invoke } } as unknown as SupabaseClient }
}

describe('material extra', () => {
  it('lee las filas y descarta las que no tienen la forma correcta', async () => {
    const filas = [
      { id: 'x1', unidad_id: null, tema: 'can', intentos: 1, contenido: lleno },
      { id: 'x2', unidad_id: null, tema: 'can', intentos: 1, contenido: { ejercicios: 'roto' } },
    ]
    const con = (r: object) => ({ from: () => ({ select: () => ({ eq: async () => r }) }) }) as unknown as SupabaseClient
    expect((await listarExtras(con({ data: filas, error: null }), 'p1'))?.map((x) => x.id)).toEqual(['x1'])
    expect(await listarExtras(con({ data: null, error: {} }), 'p1')).toBeNull()
  })

  it('el de una tarea cargada y el del tema escrito a mano no se mezclan', () => {
    const extras = [extra({ id: 'tarea', unidadId: 'u1' }), extra({ id: 'fijo' })]
    expect(extraDe(extras, 'can', { id: 'u1', unidad: u })?.id).toBe('tarea')
    expect(extraDe(extras, 'can', { id: 'u2', unidad: u })).toBeUndefined()
    expect(extraDe(extras, 'can')?.id).toBe('fijo')
    // Una tarea que usa el contenido escrito a mano comparte el del tema.
    expect(extraDe(extras, 'can', { id: 'u3' })?.id).toBe('fijo')
  })

  it('se pide una sola vez; si faltó una parte, una más', () => {
    expect(faltaPedir(undefined, true)).toBe(true)
    expect(faltaPedir(extra(), true)).toBe(false)
    const sinPreguntas = { ...lleno, preguntas: [] }
    expect(faltaPedir(extra({ material: sinPreguntas }), true)).toBe(true)
    expect(faltaPedir(extra({ material: sinPreguntas }), false)).toBe(false)
    expect(faltaPedir(extra({ material: sinPreguntas, intentos: 2 }), true)).toBe(false)
  })

  it('de una tarea manda solo el id; de cada tema escrito a mano, una base que el servidor acepta', async () => {
    const { invoke, cliente } = conInvoke(async () => ({ data: { estado: 'listo' }, error: null }))
    expect(await pedirExtra(cliente, 'p1', armarMisionDeUnidad(u), { id: 'u1', unidad: u })).toEqual({ estado: 'listo' })
    expect(invoke.mock.calls[0][1]).toMatchObject({ body: { perfilId: 'p1', unidadId: 'u1' } })
    for (const tema of ['to-be', 'present-simple', 'have-got', 'can', 'preposiciones', 'plurales'] as const) {
      await pedirExtra(cliente, 'p1', armarMision(tema))
      const { body } = invoke.mock.calls.at(-1)![1] as { body: { base: { ejercicios: { tema: string }[] } } }
      const comoLlega = JSON.stringify(body)
      expect(BASE_EXTRA.safeParse(JSON.parse(comoLlega).base).success, tema).toBe(true)
      expect(comoLlega.length, tema).toBeLessThan(60_000)
      expect(new Set(body.base.ejercicios.map((e) => e.tema))).toEqual(new Set([tema]))
    }
  })

  it('si algo falla no rompe nada: el repaso sigue con lo de siempre', async () => {
    expect(await pedirExtra(conInvoke(async () => Promise.reject(new Error('x'))).cliente, 'p1', armarMision('can'))).toEqual({ estado: 'error' })
    expect(await pedirExtra(conInvoke(async () => ({ data: null, error: {} })).cliente, 'p1', armarMision('can'))).toEqual({ estado: 'error' })
  })
})
