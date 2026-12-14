import { z } from 'zod'

// Forma que tiene que tener todo el contenido preparado (knowledge/ y content/).
// Si un archivo no cumple, los tests fallan antes de que llegue a la alumna.

export const NIVEL = z.enum(['preA1', 'A1', 'A2'])
export const ID_TEMA = z.enum(['to-be', 'present-simple', 'have-got', 'can', 'preposiciones', 'plurales'])
export type IdTema = z.infer<typeof ID_TEMA>

/** Función de cada parte de la oración: se pinta con su color (Sujeto azul, Auxiliar naranja, Verbo verde, Complemento violeta). */
export const FUNCION = z.enum(['sujeto', 'auxiliar', 'verbo', 'complemento'])
export type Funcion = z.infer<typeof FUNCION>

const textoEs = z.string().trim().min(3)
const textoEn = z.string().trim().min(1)

const ejemplo = z.object({
  en: textoEn,
  es: textoEs,
  /** Palabras que se resaltan en el ejemplo (tienen que aparecer en `en`). */
  clave: z.array(textoEn).min(1),
})

// ---------- Temas (knowledge/) ----------

export const TEMA = z
  .object({
    id: ID_TEMA,
    titulo: textoEn,
    nombreEs: textoEs,
    nivel: NIVEL,
    prerrequisitos: z.array(ID_TEMA),
    /** La regla en una frase, para chicos. */
    regla: textoEs,
    analogia: textoEs,
    /** Pasos del tema en orden (por ejemplo, afirmativa → negativa → preguntas). */
    partes: z
      .array(z.object({ id: z.string().regex(/^[a-z-]+$/), titulo: textoEs, explicacion: textoEs, ejemplos: z.array(ejemplo).min(2) }))
      .min(1),
    excepciones: z.array(z.object({ en: textoEn, es: textoEs })),
    erroresTipicos: z.array(z.object({ mal: textoEn, bien: textoEn, porque: textoEs })).min(2),
    trampaDelEspanol: textoEs,
    vocabulario: z.array(textoEn).min(6),
  })
  .superRefine((tema, ctx) => {
    if (tema.prerrequisitos.includes(tema.id)) ctx.addIssue({ code: 'custom', message: `${tema.id} no puede ser prerrequisito de sí mismo` })
    for (const parte of tema.partes)
      for (const ej of parte.ejemplos) for (const c of ej.clave) if (!ej.en.includes(c)) ctx.addIssue({ code: 'custom', message: `"${c}" no aparece en "${ej.en}"` })
  })
export type Tema = z.infer<typeof TEMA>

// ---------- Ejercicios (content/ejercicios) ----------

const baseEjercicio = {
  id: z.string().regex(/^[a-z0-9-]+$/),
  tema: ID_TEMA,
  parte: z.string(),
  nivel: NIVEL,
  /** Pista amarilla: orienta sin dar la respuesta. */
  pista: textoEs,
  traduccion: textoEs,
}

export const COMPLETAR = z
  .object({
    ...baseEjercicio,
    tipo: z.literal('completar'),
    /** Oración con un solo hueco marcado como ___ */
    oracion: z.string().refine((s) => s.split('___').length === 2, 'tiene que tener exactamente un ___'),
    respuestas: z.array(textoEn).min(1),
    /** Opciones para tocar (ayuda táctil). Incluyen la respuesta. */
    opciones: z.array(textoEn).min(2).max(4),
  })
  .refine((e) => e.respuestas.some((r) => e.opciones.includes(r)), 'las opciones tienen que incluir una respuesta')

export const ORDENAR = z.object({
  ...baseEjercicio,
  tipo: z.literal('ordenar'),
  /** Bloques en el orden correcto. La app los mezcla. */
  bloques: z.array(z.object({ texto: textoEn, funcion: FUNCION })).min(3).max(7),
  cierre: z.enum(['.', '?']),
})

export const ENCONTRAR_ERROR = z
  .object({
    ...baseEjercicio,
    tipo: z.literal('encontrar-error'),
    /** Palabras sin puntuación; el signo final va en `cierre`. */
    palabras: z.array(textoEn).min(3),
    cierre: z.enum(['.', '?']),
    indiceError: z.number().int().min(0),
    correccion: textoEn,
  })
  .refine((e) => e.indiceError < e.palabras.length, 'indiceError fuera de la oración')
  .refine((e) => e.palabras[e.indiceError] !== e.correccion, 'la corrección tiene que ser distinta de la palabra con error')

export const EJERCICIO = z.union([COMPLETAR, ORDENAR, ENCONTRAR_ERROR])
export type Ejercicio = z.infer<typeof EJERCICIO>

// ---------- Ayudas de Katy para "¿No entendí?" (content/estrategias) ----------

export const TIPO_ESTRATEGIA = z.enum(['analogia', 'paso-a-paso', 'comparar-espanol', 'bloques-color', 'ejemplo-cotidiano'])

export const ESTRATEGIA = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  tema: ID_TEMA,
  tipo: TIPO_ESTRATEGIA,
  texto: textoEs,
  ejemplo: ejemplo.optional(),
})
export type Estrategia = z.infer<typeof ESTRATEGIA>

// ---------- Cuentos (content/cuentos) ----------

export const CUENTO = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  tema: ID_TEMA,
  nivel: NIVEL,
  titulo: textoEn,
  tituloEs: textoEs,
  oraciones: z.array(z.object({ en: textoEn, es: textoEs })).min(6).max(14),
  /** Estructuras del tema que aparecen en el cuento. */
  palabrasClave: z.array(textoEn).min(2),
})
export type Cuento = z.infer<typeof CUENTO>

// ---------- Trabalenguas (content/trabalenguas) ----------

export const TRABALENGUAS = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  texto: textoEn,
  traduccion: textoEs,
  /** Sonido que entrena, contado para hispanohablantes. */
  sonido: textoEs,
  consejo: textoEs,
  nivel: NIVEL,
})
export type Trabalenguas = z.infer<typeof TRABALENGUAS>
