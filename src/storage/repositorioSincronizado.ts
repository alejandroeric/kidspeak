import type { ResultadoSync } from './repositorioPerfiles'
import { abrirBaseLocal, type EsquemaLocal } from './baseLocal'

// Datos de un perfil que se guardan primero en la compu y después se suben (el cuaderno de repaso,
// las ayudas que le sirven a Katy, los stickers y los días practicados). Igual que los perfiles: la nube es la fuente de verdad, la compu
// guarda una copia y una cola de cambios para andar sin internet, y gana el cambio más reciente.

export type ItemSincronizado = { id: string; perfilId: string; actualizadoEn: string }

export interface Fuente<T extends ItemSincronizado> {
  traer(): Promise<T[]>
  subir(items: T[]): Promise<void>
}

export interface RepositorioSincronizado<T extends ItemSincronizado> {
  obtener(perfilId: string): Promise<T[]>
  guardar(items: T[]): Promise<void>
  cantidadPendientes(): Promise<number>
  sincronizar(): Promise<ResultadoSync>
}

/** Los pares de almacenes (copia y cola) que hay en la base local. */
type Almacenes = { cuaderno: 'cuadernoPendientes'; ayudas: 'ayudasPendientes'; stickers: 'stickersPendientes'; dias: 'diasPendientes' }

const masNuevo = (a: ItemSincronizado, b: ItemSincronizado) => Date.parse(a.actualizadoEn) > Date.parse(b.actualizadoEn)

export function crearRepositorioSincronizado<A extends keyof Almacenes, T extends EsquemaLocal[A]['value']>(
  usuarioId: string,
  fuente: Fuente<T>,
  almacen: A,
  cola: Almacenes[A],
): RepositorioSincronizado<T> {
  // idb no sigue el tipo de un almacén elegido por parámetro: se trabaja con la base sin tipar.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = async () => (await abrirBaseLocal(usuarioId)) as any
  return {
    async obtener(perfilId) {
      return ((await (await db()).getAll(almacen)) as T[]).filter((i) => i.perfilId === perfilId)
    },

    async guardar(items) {
      if (items.length === 0) return
      const tx = (await db()).transaction([almacen, cola], 'readwrite')
      await Promise.all([...items.flatMap((i) => [tx.objectStore(almacen).put(i), tx.objectStore(cola).put(i)]), tx.done])
    },

    async cantidadPendientes() {
      return (await db()).count(cola)
    },

    async sincronizar() {
      const base = await db()
      let remotos: T[]
      try {
        remotos = await fuente.traer()
      } catch {
        return 'sin-conexion'
      }
      const remotoPorId = new Map(remotos.map((i) => [i.id, i]))

      // 1. Subir lo pendiente, salvo lo que en la nube esté más nuevo (otra compu).
      const pendientes: T[] = await base.getAll(cola)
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
        const actual: T | undefined = await base.get(cola, p.id)
        if (actual && actual.actualizadoEn === p.actualizadoEn) await base.delete(cola, p.id)
      }

      // 2. Bajar a la copia local lo que esté más nuevo en la nube.
      for (const remoto of remotoPorId.values()) {
        if (await base.get(cola, remoto.id)) continue
        const local: T | undefined = await base.get(almacen, remoto.id)
        if (!local || masNuevo(remoto, local)) await base.put(almacen, remoto)
      }
      return 'ok'
    },
  }
}
