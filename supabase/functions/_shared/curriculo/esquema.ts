import { z } from 'zod'

// Base pedagógica de English Adventure: el mapa del programa de primaria, los sonidos difíciles
// para hispanohablantes y la escalera de ayudas. La usan la app y la IA (como guía, no como texto
// para copiar). Está escrita con palabras propias, a partir de las fuentes de FUENTES.md.
// Vive dentro de supabase/functions/_shared porque la función del servidor solo puede leer
// archivos de esta carpeta cuando se publica.

export const NIVEL_CURRICULO = z.enum(['preA1', 'A1', 'A2', 'B1'])
/** Equivalencia con los niveles Cambridge Young Learners. */
export const NIVEL_CAMBRIDGE = { preA1: 'Starters', A1: 'Movers', A2: 'Flyers', B1: 'Preliminary' } as const

const id = z.string().regex(/^[a-z0-9-]+$/)
const textoEs = z.string().trim().min(3)

// ---------- Sonidos difíciles (pronunciación) ----------

export const SONIDO = z.object({
  id,
  /** Cómo lo nombramos con la alumna, por ejemplo "th suave". */
  nombre: textoEs,
  ejemplos: z.array(z.string().min(1)).min(3),
  /** Con qué sonido del castellano se confunde. */
  seConfundeCon: textoEs,
  /** Consejo físico, para chicos: dónde va la lengua, los labios, el aire. */
  consejo: textoEs,
  /** Pares que solo cambian en ese sonido (very / berry). Opcional. */
  pares: z.array(z.tuple([z.string(), z.string()])).default([]),
})
export type Sonido = z.infer<typeof SONIDO>

// ---------- Mapa del programa ----------

export const AREA = z.enum(['gramatica', 'fundamentos'])

export const TEMA_MAPA = z.object({
  id,
  titulo: z.string().min(1),
  nombreEs: textoEs,
  area: AREA,
  nivel: NIVEL_CURRICULO,
  /** Temas que conviene saber antes (ids de este mapa). */
  prerrequisitos: z.array(id),
  /** La idea central, como se la explicaríamos a una chica de primaria. */
  ideaClave: textoEs,
  /** Enfoque didáctico recomendado: qué mostrar primero y cómo practicarlo. */
  enfoque: textoEs,
  /** Dónde se equivocan los hispanohablantes por pensar en castellano. */
  trampaDelEspanol: textoEs,
  /** Ejemplos modelo (propios), para orientar el nivel. */
  ejemplos: z.array(z.string().min(3)).min(2),
  /** Sonidos de sonidos.json que aparecen mucho en este tema. */
  sonidos: z.array(id).default([]),
  /** Si ya tiene contenido revisado en knowledge/ y content/. */
  preparado: z.boolean(),
})
export type TemaMapa = z.infer<typeof TEMA_MAPA>

// ---------- Pedagogía: escalera de ayudas y tipos de error ----------

/** Cada "¿No entendí?" sube un escalón: de la pista más chica a la explicación más concreta. */
export const ESCALON = z.object({
  orden: z.number().int().min(1),
  id,
  nombre: textoEs,
  /** Qué hace Katy en este escalón. */
  queHace: textoEs,
  /** Ejemplo del tipo de ayuda (no del contenido). */
  ejemplo: textoEs,
})

export const TIPO_ERROR = z.object({
  id,
  nombre: textoEs,
  comoSeVe: textoEs,
  /** Escalón con el que conviene empezar para este error. */
  empezarPor: id,
})

export const PEDAGOGIA = z.object({
  principios: z.array(z.object({ id, principio: textoEs, porque: textoEs })).min(4),
  escalera: z.array(ESCALON).min(4),
  tiposDeError: z.array(TIPO_ERROR).min(4),
})
export type Pedagogia = z.infer<typeof PEDAGOGIA>
