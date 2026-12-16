import { createContext, useContext } from 'react'
import type { EjercicioDeUnidad } from '@/contenido'
import type { ErrorAnotado } from './ayudasQueSirven'
import type { Ayuda, Escalon } from './escalera'

// Lo que la tarjeta de ejercicio le pide a la app para que Katy se adapte: qué ayuda le sirvió
// antes, anotar la que le sirve ahora y pedir una ayuda nueva a la IA cuando se terminan las preparadas.

export type ServicioKaty = {
  preferida: (tema: string, tipoError: ErrorAnotado) => Escalon | undefined
  anotarQueSirvio: (tema: string, tipoError: ErrorAnotado, escalon: Escalon) => void
  /** Null si no hay ayuda nueva (sin internet, tope del día o la IA no dio una que pase los controles). */
  pedirAyudaNueva: (ejercicio: EjercicioDeUnidad, ayudasDadas: string[]) => Promise<Ayuda | null>
}

/** Sin app alrededor (tests, vistas sueltas): no recuerda nada y no pide ayudas a la IA. */
export const SIN_SERVICIO: ServicioKaty = {
  preferida: () => undefined,
  anotarQueSirvio: () => {},
  pedirAyudaNueva: async () => null,
}

export const ContextoKaty = createContext<ServicioKaty>(SIN_SERVICIO)
export const useKaty = () => useContext(ContextoKaty)
