import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { armarMision } from '@/mision/mision'
import { listarTrabalenguas, pedirTrabalenguas } from './trabalenguas'

const uno = { texto: 'She can wash shiny shoes.', traduccion: 'Ella puede lavar zapatos.', sonido: 'sh' }

describe('trabalenguas de un tema', () => {
  it('lee las filas buenas y descarta las rotas; sin conexión es null', async () => {
    const con = (r: object) => ({ from: () => ({ select: () => ({ eq: async () => r }) }) }) as unknown as SupabaseClient
    const data = [
      { tema: 'can', intentos: 1, contenido: [uno] },
      { tema: 'to-be', intentos: 1, contenido: 'roto' },
    ]
    expect((await listarTrabalenguas(con({ data, error: null }), 'p1'))?.map((x) => x.tema)).toEqual(['can'])
    expect(await listarTrabalenguas(con({ data: null, error: {} }), 'p1')).toBeNull()
  })

  it('manda el tema, el nivel y su vocabulario, y si falla no rompe nada', async () => {
    const invoke = vi.fn(async (..._a: unknown[]): Promise<unknown> => ({ data: { estado: 'listo' }, error: null }))
    const cliente = { functions: { invoke } } as unknown as SupabaseClient
    const { tema } = armarMision('can')
    expect(await pedirTrabalenguas(cliente, 'p1', tema, 1000)).toEqual({ estado: 'listo' })
    expect(invoke.mock.calls[0]).toEqual([
      'trabalenguas',
      { body: expect.objectContaining({ perfilId: 'p1', tema: 'can', nivel: 'preA1' }), timeout: 1000 },
    ])
    invoke.mockRejectedValueOnce(new Error('x'))
    expect(await pedirTrabalenguas(cliente, 'p1', tema, 1000)).toEqual({ estado: 'error' })
  })
})
