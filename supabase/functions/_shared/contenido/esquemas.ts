import { z } from 'zod'

// Forma que tiene que tener todo el contenido preparado (knowledge/ y content/).
// Si un archivo no cumple, los tests fallan antes de que llegue a la alumna.

export const NIVEL = z.enum(['preA1', 'A1', 'A2', 'B1'])
export const ID_TEMA = z.enum(['to-be', 'present-simple', 'have-got', 'can', 'preposiciones', 'plurales'])
export type IdTema = z.infer<typeof ID_TEMA>
/** Cualquier tema del mapa del currículo: el de una unidad que arma la IA. */
export const ID_TEMA_MAPA = z
  .string()
  .regex(/^[a-z0-9-]+$/)
  .max(40)

// Los esquemas de tema, ejercicio y ayuda reciben qué ids de tema aceptan: los 6 preparados
// (contenido escrito a mano) o cualquiera del mapa (unidad generada). Misma forma en los dos casos.
type IdsDeTema = typeof ID_TEMA | typeof ID_TEMA_MAPA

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

function esquemaTema<T extends IdsDeTema>(idTema: T) {
  return z
    .object({
      id: idTema,
      titulo: textoEn,
      nombreEs: textoEs,
      nivel: NIVEL,
      prerrequisitos: z.array(idTema),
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
      // Con el id genérico TypeScript no ve estas dos claves; son strings en los dos casos.
      const { id, prerrequisitos } = tema as unknown as { id: string; prerrequisitos: string[] }
      if (prerrequisitos.includes(id)) ctx.addIssue({ code: 'custom', message: `${id} no puede ser prerrequisito de sí mismo` })
      for (const parte of tema.partes)
        for (const ej of parte.ejemplos)
          for (const c of ej.clave) if (!ej.en.includes(c)) ctx.addIssue({ code: 'custom', message: `"${c}" no aparece en "${ej.en}"` })
    })
}
export const TEMA = esquemaTema(ID_TEMA)
export type Tema = z.infer<typeof TEMA>

// ---------- Ejercicios (content/ejercicios) ----------

function esquemaEjercicio<T extends IdsDeTema>(idTema: T) {
  const baseEjercicio = {
    id: z.string().regex(/^[a-z0-9-]+$/),
    tema: idTema,
    parte: z.string(),
    nivel: NIVEL,
    /** Pista amarilla, primer escalón (primer error): adónde mirar, sin dar la respuesta. */
    pista: textoEs,
    /**
     * Segundo escalón (segundo error): un ejemplo parecido ya resuelto, con su traducción y una frase que lo
     * une con el ejercicio. Opcional: las unidades guardadas antes no lo tienen.
     */
    pistaEjemplo: z.object({ en: textoEn, es: textoEs, nota: textoEs }).optional(),
    traduccion: textoEs,
    /** 1 fácil, 2 medio, 3 desafío, dentro del nivel del tema. Opcional: las unidades guardadas antes no lo tienen. */
    dificultad: z.number().int().min(1).max(3).optional(),
  }

  const COMPLETAR = z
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

  const ORDENAR = z.object({
    ...baseEjercicio,
    tipo: z.literal('ordenar'),
    /** Bloques en el orden correcto. La app los mezcla. */
    bloques: z
      .array(z.object({ texto: textoEn, funcion: FUNCION }))
      .min(3)
      .max(7),
    cierre: z.enum(['.', '?']),
  })

  const ENCONTRAR_ERROR = z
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

  return z.union([COMPLETAR, ORDENAR, ENCONTRAR_ERROR])
}
export const EJERCICIO = esquemaEjercicio(ID_TEMA)
/** Ejercicio de cualquier tema del mapa (el de una unidad generada). */
export const EJERCICIO_DE_UNIDAD = esquemaEjercicio(ID_TEMA_MAPA)
export type Ejercicio = z.infer<typeof EJERCICIO>

// ---------- Ayudas de Katy para "¿No entendí?" (content/estrategias) ----------

export const TIPO_ESTRATEGIA = z.enum(['analogia', 'paso-a-paso', 'comparar-espanol', 'bloques-color', 'ejemplo-cotidiano'])

function esquemaEstrategia<T extends IdsDeTema>(idTema: T) {
  return z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    tema: idTema,
    tipo: TIPO_ESTRATEGIA,
    texto: textoEs,
    ejemplo: ejemplo.optional(),
  })
}
export const ESTRATEGIA = esquemaEstrategia(ID_TEMA)
export type Estrategia = z.infer<typeof ESTRATEGIA>

// ---------- Cuentos (content/cuentos) ----------

/**
 * Las palabras de un texto en inglés, en orden (con sus apóstrofos: isn't, penguin's). La usan el
 * resaltado karaoke, el glosario y el script que graba los cuentos: los tres cuentan igual.
 */
export const PALABRA_EN = /[A-Za-z0-9]+(?:'[A-Za-z]+)?/g
export function palabrasDe(texto: string): string[] {
  return texto.match(PALABRA_EN) ?? []
}

/** Pregunta de comprensión: de 3 opciones o de verdadero o falso. `oracion` es dónde está la respuesta. */
export const PREGUNTA_CUENTO = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('opciones'),
    pregunta: textoEn,
    preguntaEs: textoEs,
    opciones: z.array(textoEn).length(3),
    correcta: z.number().int().min(0).max(2),
    oracion: z.number().int().min(0),
  }),
  z.object({
    tipo: z.literal('vf'),
    afirmacion: textoEn,
    afirmacionEs: textoEs,
    verdadera: z.boolean(),
    oracion: z.number().int().min(0),
  }),
])
export type PreguntaCuento = z.infer<typeof PREGUNTA_CUENTO>

/** El cuento, para un tema preparado (CUENTO) o para uno del mapa que arma la IA (en UNIDAD). */
function esquemaCuento<T extends IdsDeTema>(idTema: T) {
  return z
    .object({
      id: z.string().regex(/^[a-z0-9-]+$/),
      tema: idTema,
      nivel: NIVEL,
      titulo: textoEn,
      tituloEs: textoEs,
      oraciones: z
        .array(z.object({ en: textoEn, es: textoEs }))
        .min(6)
        .max(14),
      /** Estructuras del tema que aparecen en el cuento. */
      palabrasClave: z.array(textoEn).min(2),
      /** Significado de cada palabra del cuento (en minúsculas), para tocarla y entenderla. */
      glosario: z.array(z.object({ en: z.string().regex(/^[a-z0-9']+$/), es: z.string().trim().min(1) })),
      /** 3 de opciones y 2 de verdadero o falso. */
      preguntas: z.array(PREGUNTA_CUENTO).length(5),
    })
    .superRefine((c, ctx) => {
      const opciones = c.preguntas.filter((p) => p.tipo === 'opciones')
      if (opciones.length !== 3) ctx.addIssue({ code: 'custom', path: ['preguntas'], message: 'Van 3 de opciones y 2 de verdadero o falso.' })
      c.preguntas.forEach((p, i) => {
        if (p.oracion >= c.oraciones.length)
          ctx.addIssue({ code: 'custom', path: ['preguntas', i, 'oracion'], message: 'No hay oración con ese número.' })
        if (p.tipo === 'opciones' && new Set(p.opciones.map((o) => o.toLowerCase())).size !== 3)
          ctx.addIssue({ code: 'custom', path: ['preguntas', i, 'opciones'], message: 'Las 3 opciones tienen que ser distintas.' })
      })
      const enGlosario = new Set(c.glosario.map((g) => g.en))
      const faltan = [...new Set(c.oraciones.flatMap((o) => palabrasDe(o.en)).map((p) => p.toLowerCase()))].filter((p) => !enGlosario.has(p))
      if (faltan.length) ctx.addIssue({ code: 'custom', path: ['glosario'], message: `Faltan en el glosario: ${faltan.join(', ')}.` })
    })
}
export const CUENTO = esquemaCuento(ID_TEMA)
export type Cuento = z.infer<typeof CUENTO>
/** El cuento de una unidad armada por la IA: del tema del mapa, sin grabación. */
export const CUENTO_DE_UNIDAD = esquemaCuento(ID_TEMA_MAPA)
export type CuentoDeUnidad = z.infer<typeof CUENTO_DE_UNIDAD>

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

/** Uno que escribió la IA para un tema (tabla trabalenguas). sonido: el id en curriculo/sonidos.json; de ahí sale el consejo. */
export const TRABALENGUAS_NUEVO = z.object({ texto: textoEn, traduccion: textoEs, sonido: z.string() })
export type TrabalenguasNuevo = z.infer<typeof TRABALENGUAS_NUEVO>

// ---------- Unidad armada por la IA (Etapa 4b) ----------

/**
 * Lo que arma el servidor para un tema que no está preparado: el tema (explicación y ejemplos),
 * ejercicios de los 3 tipos para "Practicá con ayuda" y "Probá sola", y ayudas para "¿No entendí?".
 */
export const UNIDAD = z.object({
  tema: esquemaTema(ID_TEMA_MAPA),
  ejercicios: z.array(EJERCICIO_DE_UNIDAD).min(6).max(24),
  estrategias: z.array(esquemaEstrategia(ID_TEMA_MAPA)).min(2).max(8),
  /** Etapa 5b. Opcional: si el cuento no pasa los controles, la unidad sigue sin él. */
  cuento: CUENTO_DE_UNIDAD.optional(),
})
export type Unidad = z.infer<typeof UNIDAD>
/** Los pasos del armado (Etapa 9): primero la teoría y las ayudas; después los ejercicios y el cuento. */
export const TEORIA_DE_UNIDAD = UNIDAD.pick({ tema: true, estrategias: true })
export const EJERCICIOS_DE_UNIDAD = z.object({ ejercicios: z.array(EJERCICIO_DE_UNIDAD).min(1).max(24) })
export type EjercicioDeUnidad = Unidad['ejercicios'][number]

/** Ejercicios y preguntas nuevos para repasar un tema terminado (tabla material_extra). */
export const MATERIAL_EXTRA = z.object({
  ejercicios: z.array(EJERCICIO_DE_UNIDAD),
  /** Tandas de 5 preguntas (3 de opciones y 2 de verdadero o falso). */
  preguntas: z.array(z.array(PREGUNTA_CUENTO).length(5)),
})
export type MaterialExtra = z.infer<typeof MATERIAL_EXTRA>
/** Cuántas veces se le puede pedir a la IA el material de un mismo tema. */
export const INTENTOS_EXTRA = 2
export type TemaDeUnidad = Unidad['tema']
export type EstrategiaDeUnidad = Unidad['estrategias'][number]
