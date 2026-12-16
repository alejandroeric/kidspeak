export type EstadoEstacion = 'hecha' | 'actual' | 'bloqueada'

/** Qué pin ilustrado lleva la estación (public/img/pines). */
export type PinEstacion = 'explora' | 'mira' | 'practica' | 'proba' | 'repaso' | 'cuento' | 'tarea'

export type Estacion = {
  id: string
  titulo: string
  estado: EstadoEstacion
  pin: PinEstacion
}

export const TEXTO_ESTADO: Record<EstadoEstacion, string> = {
  hecha: 'hecha',
  actual: 'te toca ahora',
  bloqueada: 'todavía bloqueada',
}
