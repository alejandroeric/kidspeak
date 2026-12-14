import type { Funcion } from '@/contenido'

// Cada parte de la oración tiene su color y su nombre, así no depende solo del color.
export const ESTILO_FUNCION: Record<Funcion, { clase: string; nombre: string }> = {
  sujeto: { clase: 'bg-sujeto border-sujeto-borde', nombre: 'quién' },
  auxiliar: { clase: 'bg-auxiliar border-auxiliar-borde', nombre: 'ayudante' },
  verbo: { clase: 'bg-verbo border-verbo-borde', nombre: 'acción' },
  complemento: { clase: 'bg-complemento border-complemento-borde', nombre: 'resto' },
}
