import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { ProveedorFalso } from '../ia/proveedor.ts'
import type { Dependencias } from './armar.ts'
import { ayudaNueva } from './ayuda.ts'
import { unidadDePrueba } from './deprueba.ts'

const ejercicio = unidadDePrueba().ejercicios.find((e) => e.id === 'cn-c1')! // Penguins can ___ very well. (swim)

function deps(respuestas: string | string[], tope = 20) {
  const ia = new ProveedorFalso({ respuestas: { 'ayuda-nueva': respuestas } })
  const cache = new Map<string, unknown>()
  let llamadas = 0
  const tipos: string[] = []
  const d: Dependencias = {
    ia,
    cache: { leer: async (c) => cache.get(c) ?? null, guardar: async (c, _t, r) => void cache.set(c, r) },
    sumarLlamada: async (tipo) => {
      tipos.push(tipo)
      return ++llamadas <= tope
    },
    devolverLlamada: async () => void llamadas--,
    hash: async (t) => createHash('sha256').update(t).digest('hex'),
  }
  return { ia, d, tipos }
}

describe('ayudaNueva', () => {
  it('devuelve una ayuda nueva sin mandarle la respuesta a la IA', async () => {
    const { ia, d, tipos } = deps(JSON.stringify({ texto: 'Pensá en qué forma tiene el verbo cuando va justo después de can.' }))
    const r = await ayudaNueva({ ejercicio, ayudasDadas: ['Mirá el ejemplo.'] }, d)
    // Cuenta para su propio tope: pedir ayudas no gasta el cupo de las tareas.
    expect(tipos).toEqual(['ayuda'])
    expect(r).toEqual({ estado: 'lista', ayuda: { texto: 'Pensá en qué forma tiene el verbo cuando va justo después de can.' } })
    const contexto = (ia.pedidos[0] as { contexto: string }).contexto
    expect(contexto).toMatch(/Mirá el ejemplo/)
    expect(contexto).not.toMatch(/"swim"|swim very/)
  })

  it('si la ayuda regala la respuesta, reintenta; si sigue igual, no la muestra', async () => {
    const { ia, d } = deps(JSON.stringify({ texto: 'Va swim, sin to y sin s.' }))
    expect(await ayudaNueva({ ejercicio, ayudasDadas: [] }, d)).toEqual({ estado: 'sin-ayuda' })
    expect(ia.pedidos).toHaveLength(2)
    expect((ia.pedidos[1] as { correccion?: { problemas: string[] } }).correccion?.problemas[0]).toMatch(/dice la respuesta/)
  })

  it('la misma ayuda pedida otra vez sale de la caché, y el tope se respeta', async () => {
    const { ia, d } = deps(JSON.stringify({ texto: 'Pensá en cómo queda el verbo después de can.' }))
    await ayudaNueva({ ejercicio, ayudasDadas: [] }, d)
    await ayudaNueva({ ejercicio, ayudasDadas: [] }, d)
    expect(ia.pedidos).toHaveLength(1)
    expect(await ayudaNueva({ ejercicio, ayudasDadas: [] }, deps('{}', 0).d)).toEqual({ estado: 'tope' })
  })
})
