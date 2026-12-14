import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Perfil } from '@/perfil/perfil'
import type { Intento } from './repositorioIntentos'

// Base local (IndexedDB), una por cuenta para que dos cuentas en la misma compu no se mezclen.
// Versión 1: perfiles + pendientes (Etapa 2). Versión 2: suma la cola de intentos (Etapa 4a).
// Los cambios de versión solo agregan almacenes: nunca borran lo que ya había.

export interface EsquemaLocal extends DBSchema {
  perfiles: { key: string; value: Perfil }
  pendientes: { key: string; value: Perfil }
  intentosPendientes: { key: string; value: Intento }
}

const abiertas = new Map<string, Promise<IDBPDatabase<EsquemaLocal>>>()

export function abrirBaseLocal(usuarioId: string): Promise<IDBPDatabase<EsquemaLocal>> {
  let base = abiertas.get(usuarioId)
  if (!base) {
    base = openDB<EsquemaLocal>(`kidspeak-${usuarioId}`, 2, {
      upgrade(db, versionAnterior) {
        if (versionAnterior < 1) {
          db.createObjectStore('perfiles', { keyPath: 'id' })
          db.createObjectStore('pendientes', { keyPath: 'id' })
        }
        if (versionAnterior < 2) db.createObjectStore('intentosPendientes', { keyPath: 'id' })
      },
    })
    abiertas.set(usuarioId, base)
  }
  return base
}
