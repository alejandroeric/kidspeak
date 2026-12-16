import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ItemCuaderno } from '@/cuaderno/cuaderno'
import { filaAItemCuaderno, itemCuadernoAFila } from './fuenteSupabase'
import { crearRepositorioCuaderno, type FuenteCuaderno } from './repositorioCuaderno'

// Nube falsa en memoria, con un interruptor para simular que no hay internet.
function nubeFalsa() {
  const datos = new Map<string, ItemCuaderno>()
  let conectada = true
  const fuente: FuenteCuaderno = {
    async traer() {
      if (!conectada) throw new Error('sin red')
      return [...datos.values()].map((i) => structuredClone(i))
    },
    async subir(items) {
      if (!conectada) throw new Error('sin red')
      for (const i of items) datos.set(i.id, structuredClone(i))
    },
  }
  return { fuente, datos, desconectar: () => (conectada = false), conectar: () => (conectada = true) }
}

const item = (cambios: Partial<ItemCuaderno> = {}): ItemCuaderno => ({
  id: 'p1|estructura|can:negativa',
  perfilId: 'p1',
  tipo: 'estructura',
  tema: 'can',
  clave: 'negativa',
  caja: 1,
  proximo: '2026-12-17',
  aprendido: false,
  ultimoEjercicio: 'cn-c2',
  actualizadoEn: '2026-12-16T10:00:00.000Z',
  ...cambios,
})

let usuario = 0
beforeEach(() => {
  usuario++ // base local nueva en cada test
})

describe('repositorio del cuaderno', () => {
  it('sin internet guarda en la compu y sube al volver', async () => {
    const nube = nubeFalsa()
    const repo = crearRepositorioCuaderno(`c${usuario}`, nube.fuente)
    nube.desconectar()
    await repo.guardar([item()])
    expect(await repo.sincronizar()).toBe('sin-conexion')
    expect(await repo.obtener('p1')).toHaveLength(1)
    expect(await repo.cantidadPendientes()).toBe(1)

    nube.conectar()
    expect(await repo.sincronizar()).toBe('ok')
    expect(nube.datos.get(item().id)?.caja).toBe(1)
    expect(await repo.cantidadPendientes()).toBe(0)
  })

  it('baja lo de otra compu, y si la nube tiene un cambio más nuevo no lo pisa', async () => {
    const nube = nubeFalsa()
    nube.datos.set(item().id, item({ caja: 3, actualizadoEn: '2026-12-20T10:00:00.000Z' }))
    const repo = crearRepositorioCuaderno(`c${usuario}`, nube.fuente)
    await repo.guardar([item({ caja: 2, actualizadoEn: '2026-12-18T10:00:00.000Z' })])
    await repo.sincronizar()
    expect(nube.datos.get(item().id)?.caja).toBe(3)
    expect((await repo.obtener('p1'))[0].caja).toBe(3)
  })

  it('solo devuelve los del perfil pedido', async () => {
    const repo = crearRepositorioCuaderno(`c${usuario}`, nubeFalsa().fuente)
    await repo.guardar([item(), item({ id: 'p2|estructura|can:negativa', perfilId: 'p2' })])
    expect((await repo.obtener('p2')).map((i) => i.perfilId)).toEqual(['p2'])
  })

  it('ida y vuelta con la fila de Supabase', () => {
    expect(filaAItemCuaderno(itemCuadernoAFila(item()))).toEqual(item())
  })
})
