import type { ResultadoSync } from './repositorioPerfiles'
import { abrirBaseLocal } from './baseLocal'

// Intentos de ejercicios: solo se agregan. Se guardan primero en la compu (cola) y se suben
// cuando hay internet. Como cada uno tiene su id, subir dos veces el mismo no lo duplica.

export type EstacionConEjercicios = 'practica' | 'proba' | 'repaso'

export type Intento = {
  id: string
  perfilId: string
  ejercicioId: string
  tema: string
  estacion: EstacionConEjercicios
  aciertoPrimerIntento: boolean
  intentos: number
  pistasUsadas: number
  resuelto: boolean
  creadoEn: string
}

export interface FuenteIntentos {
  subir(intentos: Intento[]): Promise<void>
}

export interface RepositorioIntentos {
  registrar(intento: Intento): Promise<void>
  cantidadPendientes(): Promise<number>
  sincronizar(): Promise<ResultadoSync>
}

export function crearRepositorioIntentos(usuarioId: string, fuente: FuenteIntentos): RepositorioIntentos {
  const db = () => abrirBaseLocal(usuarioId)
  return {
    async registrar(intento) {
      await (await db()).put('intentosPendientes', intento)
    },
    async cantidadPendientes() {
      return (await db()).count('intentosPendientes')
    },
    async sincronizar() {
      const base = await db()
      const pendientes = await base.getAll('intentosPendientes')
      if (pendientes.length === 0) return 'ok'
      try {
        await fuente.subir(pendientes)
      } catch {
        return 'sin-conexion'
      }
      const tx = base.transaction('intentosPendientes', 'readwrite')
      await Promise.all([...pendientes.map((p) => tx.store.delete(p.id)), tx.done])
      return 'ok'
    },
  }
}
