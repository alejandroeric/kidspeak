export type EstadoEstacion = 'hecha' | 'actual' | 'bloqueada'

export type Estacion = {
  id: string
  titulo: string
  estado: EstadoEstacion
}

export const TEXTO_ESTADO: Record<EstadoEstacion, string> = {
  hecha: 'hecha',
  actual: 'te toca ahora',
  bloqueada: 'todavía bloqueada',
}
