import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Perfil } from '@/perfil/perfil'
import type { ItemCuaderno } from '@/cuaderno/cuaderno'
import type { AyudaQueSirve } from '@/katy/ayudasQueSirven'
import type { Intento } from './repositorioIntentos'

// Base local (IndexedDB), una por cuenta para que dos cuentas en la misma compu no se mezclen.
// Versión 1: perfiles + pendientes (Etapa 2). Versión 2: suma la cola de intentos (Etapa 4a).
// Versión 3: el cuaderno de repaso y sus cambios pendientes de subir (Etapa 6).
// Versión 4: las ayudas de Katy que le sirvieron, con su cola (Etapa 7).
// Los cambios de versión solo agregan almacenes: nunca borran lo que ya había.

export interface EsquemaLocal extends DBSchema {
  perfiles: { key: string; value: Perfil }
  pendientes: { key: string; value: Perfil }
  intentosPendientes: { key: string; value: Intento }
  cuaderno: { key: string; value: ItemCuaderno }
  cuadernoPendientes: { key: string; value: ItemCuaderno }
  ayudas: { key: string; value: AyudaQueSirve }
  ayudasPendientes: { key: string; value: AyudaQueSirve }
}

const abiertas = new Map<string, Promise<IDBPDatabase<EsquemaLocal>>>()

export function abrirBaseLocal(usuarioId: string): Promise<IDBPDatabase<EsquemaLocal>> {
  let base = abiertas.get(usuarioId)
  if (!base) {
    base = openDB<EsquemaLocal>(`kidspeak-${usuarioId}`, 4, {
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
      },
    })
    abiertas.set(usuarioId, base)
  }
  return base
}
