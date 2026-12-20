import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Perfil } from '@/perfil/perfil'
import type { ItemCuaderno } from '@/cuaderno/cuaderno'
import type { AyudaQueSirve } from '@/katy/ayudasQueSirven'
import type { Intento } from './repositorioIntentos'
import type { DiaPracticado, StickerGanado } from '@/stickers/logros'

// Base local (IndexedDB), una por cuenta para que dos cuentas en la misma compu no se mezclen.
// Versión 1: perfiles + pendientes (Etapa 2). Versión 2: suma la cola de intentos (Etapa 4a).
// Versión 3: el cuaderno de repaso y sus cambios pendientes de subir (Etapa 6).
// Versión 4: las ayudas de Katy que le sirvieron, con su cola (Etapa 7).
// Versión 5: los stickers ganados y los días practicados, cada uno con su cola (Etapa 10).
// Los cambios de versión solo agregan almacenes: nunca borran lo que ya había.

export interface EsquemaLocal extends DBSchema {
  perfiles: { key: string; value: Perfil }
  pendientes: { key: string; value: Perfil }
  intentosPendientes: { key: string; value: Intento }
  cuaderno: { key: string; value: ItemCuaderno }
  cuadernoPendientes: { key: string; value: ItemCuaderno }
  ayudas: { key: string; value: AyudaQueSirve }
  ayudasPendientes: { key: string; value: AyudaQueSirve }
  stickers: { key: string; value: StickerGanado }
  stickersPendientes: { key: string; value: StickerGanado }
  dias: { key: string; value: DiaPracticado }
  diasPendientes: { key: string; value: DiaPracticado }
}

const abiertas = new Map<string, Promise<IDBPDatabase<EsquemaLocal>>>()

export function abrirBaseLocal(usuarioId: string): Promise<IDBPDatabase<EsquemaLocal>> {
  let base = abiertas.get(usuarioId)
  if (!base) {
    base = openDB<EsquemaLocal>(`kidspeak-${usuarioId}`, 5, {
      upgrade(db, versionAnterior) {
        if (versionAnterior < 1) {
          db.createObjectStore('perfiles', { keyPath: 'id' })
          db.createObjectStore('pendientes', { keyPath: 'id' })
        }
        if (versionAnterior < 2) db.createObjectStore('intentosPendientes', { keyPath: 'id' })
        if (versionAnterior < 3) {
          db.createObjectStore('cuaderno', { keyPath: 'id' })
          db.createObjectStore('cuadernoPendientes', { keyPath: 'id' })
        }
        if (versionAnterior < 4) {
          db.createObjectStore('ayudas', { keyPath: 'id' })
          db.createObjectStore('ayudasPendientes', { keyPath: 'id' })
        }
        if (versionAnterior < 5) {
          for (const almacen of ['stickers', 'stickersPendientes', 'dias', 'diasPendientes'] as const)
            db.createObjectStore(almacen, { keyPath: 'id' })
        }
      },
    })
    abiertas.set(usuarioId, base)
  }
  return base
}
