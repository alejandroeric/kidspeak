import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Perfil } from '@/perfil/perfil'

// Repositorio de perfiles: las pantallas solo hablan con esto.
// - La nube (Supabase) es la fuente de verdad.
// - IndexedDB guarda una copia local y una cola de cambios pendientes, para que la app siga
//   andando sin internet y sincronice al volver.
// - Conflictos: gana el cambio más reciente (actualizadoEn).

/** Lo que el repositorio necesita de la nube. La implementación real usa Supabase; los tests, una falsa. */
export interface FuentePerfiles {
  traer(): Promise<Perfil[]>
  subir(perfil: Perfil): Promise<void>
}

export type ResultadoSync = 'ok' | 'sin-conexion'

export interface RepositorioPerfiles {
  obtener(): Promise<Perfil | null>
  guardar(perfil: Perfil): Promise<void>
  cantidadPendientes(): Promise<number>
  sincronizar(): Promise<ResultadoSync>
}

interface EsquemaLocal extends DBSchema {
  perfiles: { key: string; value: Perfil }
  pendientes: { key: string; value: Perfil }
}

const masNuevo = (a: Perfil, b: Perfil) => Date.parse(a.actualizadoEn) > Date.parse(b.actualizadoEn)

/** Una base local por cuenta, para que dos cuentas en la misma máquina no se mezclen. */
export function crearRepositorioPerfiles(usuarioId: string, fuente: FuentePerfiles): RepositorioPerfiles {
  let conexion: Promise<IDBPDatabase<EsquemaLocal>> | null = null
  const db = () =>
    (conexion ??= openDB<EsquemaLocal>(`kidspeak-${usuarioId}`, 1, {
      upgrade(base) {
        base.createObjectStore('perfiles', { keyPath: 'id' })
        base.createObjectStore('pendientes', { keyPath: 'id' })
      },
    }))

  return {
    async obtener() {
      const todos = await (await db()).getAll('perfiles')
      // El MVP usa un solo perfil; si hubiera varios, el más reciente.
      return todos.sort((a, b) => Date.parse(b.actualizadoEn) - Date.parse(a.actualizadoEn))[0] ?? null
    },

    async guardar(perfil) {
      const tx = (await db()).transaction(['perfiles', 'pendientes'], 'readwrite')
      await Promise.all([tx.objectStore('perfiles').put(perfil), tx.objectStore('pendientes').put(perfil), tx.done])
    },

    async cantidadPendientes() {
      return (await db()).count('pendientes')
    },

    async sincronizar() {
      const base = await db()

      let remotos: Perfil[]
      try {
        remotos = await fuente.traer()
      } catch {
        return 'sin-conexion'
      }
      const remotoPorId = new Map(remotos.map((p) => [p.id, p]))

      // 1. Subir lo pendiente, salvo que en la nube haya una versión más nueva (otra máquina).
      for (const pendiente of await base.getAll('pendientes')) {
        const remoto = remotoPorId.get(pendiente.id)
        if (!remoto || !masNuevo(remoto, pendiente)) {
          try {
            await fuente.subir(pendiente)
          } catch {
            return 'sin-conexion'
          }
          remotoPorId.set(pendiente.id, pendiente)
        }
        // Se saca de la cola solo si nadie lo editó mientras subía.
        const actual = await base.get('pendientes', pendiente.id)
        if (actual && actual.actualizadoEn === pendiente.actualizadoEn) {
          await base.delete('pendientes', pendiente.id)
        }
      }

      // 2. Bajar a la copia local lo que esté más nuevo en la nube.
      for (const remoto of remotoPorId.values()) {
        if (await base.get('pendientes', remoto.id)) continue
        const local = await base.get('perfiles', remoto.id)
        if (!local || masNuevo(remoto, local)) await base.put('perfiles', remoto)
      }
      return 'ok'
    },
  }
}
