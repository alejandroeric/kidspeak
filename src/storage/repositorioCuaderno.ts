import type { ItemCuaderno } from '@/cuaderno/cuaderno'
import type { ResultadoSync } from './repositorioPerfiles'
import { abrirBaseLocal } from './baseLocal'

// "Mi cuaderno de repaso": igual que los perfiles, la nube es la fuente de verdad y la compu
// guarda una copia y una cola de cambios para andar sin internet. Gana el cambio más reciente.

export interface FuenteCuaderno {
  traer(): Promise<ItemCuaderno[]>
  subir(items: ItemCuaderno[]): Promise<void>
}

export interface RepositorioCuaderno {
  obtener(perfilId: string): Promise<ItemCuaderno[]>
  guardar(items: ItemCuaderno[]): Promise<void>
  cantidadPendientes(): Promise<number>
  sincronizar(): Promise<ResultadoSync>
}

const masNuevo = (a: ItemCuaderno, b: ItemCuaderno) => Date.parse(a.actualizadoEn) > Date.parse(b.actualizadoEn)

export function crearRepositorioCuaderno(usuarioId: string, fuente: FuenteCuaderno): RepositorioCuaderno {
  const db = () => abrirBaseLocal(usuarioId)
  return {
    async obtener(perfilId) {
      return (await (await db()).getAll('cuaderno')).filter((i) => i.perfilId === perfilId)
    },

    async guardar(items) {
      if (items.length === 0) return
      const tx = (await db()).transaction(['cuaderno', 'cuadernoPendientes'], 'readwrite')
      await Promise.all([...items.flatMap((i) => [tx.objectStore('cuaderno').put(i), tx.objectStore('cuadernoPendientes').put(i)]), tx.done])
    },

    async cantidadPendientes() {
      return (await db()).count('cuadernoPendientes')
    },

    async sincronizar() {
      const base = await db()
      let remotos: ItemCuaderno[]
      try {
        remotos = await fuente.traer()
      } catch {
        return 'sin-conexion'
      }
      const remotoPorId = new Map(remotos.map((i) => [i.id, i]))

      // 1. Subir lo pendiente, salvo lo que en la nube esté más nuevo (otra compu).
      const pendientes = await base.getAll('cuadernoPendientes')
      const aSubir = pendientes.filter((p) => !remotoPorId.has(p.id) || !masNuevo(remotoPorId.get(p.id)!, p))
      if (aSubir.length) {
        try {
          await fuente.subir(aSubir)
        } catch {
          return 'sin-conexion'
        }
        for (const p of aSubir) remotoPorId.set(p.id, p)
      }
      // Se sacan de la cola solo los que nadie cambió mientras subían.
      for (const p of pendientes) {
        const actual = await base.get('cuadernoPendientes', p.id)
        if (actual && actual.actualizadoEn === p.actualizadoEn) await base.delete('cuadernoPendientes', p.id)
      }

      // 2. Bajar a la copia local lo que esté más nuevo en la nube.
      for (const remoto of remotoPorId.values()) {
        if (await base.get('cuadernoPendientes', remoto.id)) continue
        const local = await base.get('cuaderno', remoto.id)
        if (!local || masNuevo(remoto, local)) await base.put('cuaderno', remoto)
      }
      return 'ok'
    },
  }
}
