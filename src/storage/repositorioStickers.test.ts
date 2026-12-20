import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { describe, expect, it } from 'vitest'
import type { DiaPracticado, StickerGanado } from '@/stickers/logros'
import { abrirBaseLocal } from './baseLocal'
import { diaAFila, filaADia, filaASticker, stickerAFila } from './fuenteSupabase'
import { crearRepositorioSincronizado, type Fuente } from './repositorioSincronizado'

function nubeFalsa<T extends { id: string }>() {
  const datos = new Map<string, T>()
  let conectada = true
  const fuente: Fuente<T & { perfilId: string; actualizadoEn: string }> = {
    async traer() {
      if (!conectada) throw new Error('sin red')
      return [...datos.values()].map((i) => structuredClone(i)) as never
    },
    async subir(items) {
      if (!conectada) throw new Error('sin red')
      // Como la tabla: si ya estaba, no se toca.
      for (const i of items) if (!datos.has(i.id)) datos.set(i.id, structuredClone(i))
    },
  }
  return { fuente, datos, desconectar: () => (conectada = false), conectar: () => (conectada = true) }
}

const sticker: StickerGanado = { id: 'p1|sticker_cuento', perfilId: 'p1', sticker: 'sticker_cuento', actualizadoEn: '2026-12-20T18:00:00.000Z' }
const dia: DiaPracticado = { id: 'p1|2026-12-20', perfilId: 'p1', dia: '2026-12-20', actualizadoEn: '2026-12-20T18:00:00.000Z' }

describe('stickers y días en la compu y en la nube', () => {
  it('sin internet se guardan en la compu y suben al volver', async () => {
    const nube = nubeFalsa<StickerGanado>()
    const repo = crearRepositorioSincronizado('s1', nube.fuente, 'stickers', 'stickersPendientes')
    nube.desconectar()
    await repo.guardar([sticker])
    expect(await repo.sincronizar()).toBe('sin-conexion')
    expect(await repo.obtener('p1')).toEqual([sticker])
    nube.conectar()
    expect(await repo.sincronizar()).toBe('ok')
    expect(nube.datos.get(sticker.id)).toEqual(sticker)
    expect(await repo.cantidadPendientes()).toBe(0)
  })

  it('baja los días anotados en otra compu', async () => {
    const nube = nubeFalsa<DiaPracticado>()
    nube.datos.set(dia.id, dia)
    const repo = crearRepositorioSincronizado('s2', nube.fuente, 'dias', 'diasPendientes')
    expect(await repo.sincronizar()).toBe('ok')
    expect(await repo.obtener('p1')).toEqual([dia])
    expect(await repo.obtener('otro')).toEqual([])
  })

  it('las filas de la base van y vuelven sin cambiar', () => {
    expect(filaASticker(stickerAFila(sticker))).toEqual(sticker)
    expect(filaADia(diaAFila(dia))).toEqual(dia)
    expect(stickerAFila(sticker)).toEqual({ perfil_id: 'p1', sticker: 'sticker_cuento', actualizado_en: sticker.actualizadoEn })
  })

  it('una base de la versión 4 se actualiza sin perder el cuaderno', async () => {
    const vieja = await openDB('kidspeak-v4', 4, {
      upgrade(db) {
        for (const a of ['perfiles', 'pendientes', 'intentosPendientes', 'cuaderno', 'cuadernoPendientes', 'ayudas', 'ayudasPendientes'])
          db.createObjectStore(a, { keyPath: 'id' })
      },
    })
    await vieja.put('cuaderno', { id: 'c1' })
    vieja.close()
    const base = await abrirBaseLocal('v4')
    expect(await base.get('cuaderno', 'c1')).toEqual({ id: 'c1' })
    expect([...base.objectStoreNames]).toEqual(expect.arrayContaining(['stickers', 'stickersPendientes', 'dias', 'diasPendientes']))
  })
})
