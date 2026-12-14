import { EJERCICIOS, TEMAS, type Ejercicio, type IdTema, type Tema } from '@/contenido'
import { prerrequisitosDe } from '@/contenido/grafo'

// Lógica de la Misión, sin pantallas: qué estaciones tiene, qué ejercicios van en cada una
// y cómo se corrige cada tipo. Todo calculado por el código, sin IA.

export type TipoEstacion = 'explora' | 'mira' | 'practica' | 'repaso' | 'proba' | 'tarea'

export type Estacion = {
  id: string
  tipo: TipoEstacion
  titulo: string
  tema: IdTema
  ejercicios: Ejercicio[]
}

export type Mision = { tema: Tema; estaciones: Estacion[] }

const TIPOS_EJERCICIO = ['completar', 'ordenar', 'encontrar-error'] as const

/** Ejercicios del banco de un tema: el n-ésimo de cada tipo (uno de completar, uno de ordenar, uno de error). */
function vueltaDeEjercicios(tema: IdTema, vuelta: number): Ejercicio[] {
  return TIPOS_EJERCICIO.flatMap((tipo) => {
    const delTipo = EJERCICIOS.filter((e) => e.tema === tema && e.tipo === tipo)
    return delTipo.length ? [delTipo[vuelta % delTipo.length]] : []
  })
}

export function temaPorId(id: IdTema): Tema {
  const tema = TEMAS.find((t) => t.id === id)
  if (!tema) throw new Error(`No existe el tema ${id}`)
  return tema
}

export function armarMision(id: IdTema): Mision {
  const tema = temaPorId(id)
  return {
    tema,
    estaciones: [
      { id: 'explora', tipo: 'explora', titulo: 'Explorá', tema: id, ejercicios: [] },
      { id: 'mira', tipo: 'mira', titulo: 'Mirá y escuchá', tema: id, ejercicios: [] },
      { id: 'practica', tipo: 'practica', titulo: 'Practicá con ayuda', tema: id, ejercicios: vueltaDeEjercicios(id, 0) },
      { id: 'proba', tipo: 'proba', titulo: 'Probá sola', tema: id, ejercicios: vueltaDeEjercicios(id, 1) },
      { id: 'tarea', tipo: 'tarea', titulo: 'Volvé a tu tarea', tema: id, ejercicios: [] },
    ],
  }
}

/** Resultado de un ejercicio, para decidir si hace falta repasar el tema anterior. */
export type ResultadoEjercicio = { aciertoPrimerIntento: boolean; pistasUsadas: number; resuelto: boolean }

/** Le costó si en la mayoría de los ejercicios necesitó pista o no lo resolvió. */
export function leCosto(resultados: ResultadoEjercicio[]): boolean {
  if (resultados.length === 0) return false
  const dificiles = resultados.filter((r) => !r.resuelto || r.pistasUsadas > 0).length
  return dificiles * 2 > resultados.length
}

/**
 * Si le costó "Practicá con ayuda", inserta antes de "Probá sola" una estación de repaso del
 * prerrequisito más cercano. Si el tema no tiene prerrequisito, o ya hay repaso, no cambia nada.
 */
export function agregarRepasoSiHaceFalta(mision: Mision, resultadosPractica: ResultadoEjercicio[]): Mision {
  if (!leCosto(resultadosPractica)) return mision
  if (mision.estaciones.some((e) => e.tipo === 'repaso')) return mision
  const previo = prerrequisitosDe(mision.tema.id, TEMAS).at(-1)
  if (!previo) return mision
  const repaso: Estacion = {
    id: 'repaso',
    tipo: 'repaso',
    titulo: `Repaso: ${temaPorId(previo).titulo}`,
    tema: previo,
    ejercicios: vueltaDeEjercicios(previo, 2).slice(0, 2),
  }
  const i = mision.estaciones.findIndex((e) => e.tipo === 'proba')
  return { ...mision, estaciones: [...mision.estaciones.slice(0, i), repaso, ...mision.estaciones.slice(i)] }
}

// ---------- Corrección ----------

/** Compara sin que importen mayúsculas, espacios de más ni el tipo de apóstrofo. */
export function normalizar(texto: string): string {
  return texto
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function corregirCompletar(respuestas: readonly string[], dada: string): boolean {
  const limpia = normalizar(dada)
  return limpia.length > 0 && respuestas.some((r) => normalizar(r) === limpia)
}

/** Correcto si el texto armado coincide con el orden correcto (aunque haya bloques con el mismo texto). */
export function corregirOrdenar(correctos: readonly string[], armados: readonly string[]): boolean {
  return correctos.length === armados.length && correctos.every((t, i) => normalizar(t) === normalizar(armados[i]))
}

/** Opciones para corregir la palabra con error: la corrección y otras formas del mismo tema. */
export function opcionesDeCorreccion(ejercicio: Extract<Ejercicio, { tipo: 'encontrar-error' }>): string[] {
  const malo = normalizar(ejercicio.palabras[ejercicio.indiceError])
  const bueno = normalizar(ejercicio.correccion)
  const delTema = EJERCICIOS.filter((e) => e.tema === ejercicio.tema && e.tipo === 'completar').flatMap((e) =>
    e.tipo === 'completar' ? e.opciones : [],
  )
  const distractores = [...new Set(delTema.map(normalizar))].filter((o) => o !== bueno && o !== malo)
  // Siempre la misma opción para el mismo ejercicio (sin azar): elegida por largo parecido.
  const distractor = distractores.sort((a, b) => Math.abs(a.length - bueno.length) - Math.abs(b.length - bueno.length))[0]
  const opciones = distractor ? [ejercicio.correccion, distractor] : [ejercicio.correccion]
  return ordenEstable(opciones, ejercicio.id)
}

/** Mezcla determinista: el mismo ejercicio siempre muestra el mismo orden (los tests lo pueden prever). */
export function ordenEstable<T>(lista: readonly T[], semilla: string): T[] {
  let h = 0
  for (const c of semilla) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0
    const j = h % (i + 1)
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

/** Bloques mezclados para ordenar, sin que queden por casualidad ya en el orden correcto. */
export function mezclarBloques<T>(bloques: readonly T[], semilla: string): T[] {
  const mezcla = ordenEstable(bloques, semilla)
  const igual = mezcla.every((b, i) => b === bloques[i])
  return igual && bloques.length > 1 ? [...mezcla.slice(1), mezcla[0]] : mezcla
}

/** Oración armada a partir de los textos y el signo de cierre. */
export function unirOracion(textos: readonly string[], cierre: string): string {
  return `${textos.join(' ')}${cierre}`
}

/** La oración ya corregida, para mostrarla y escucharla después de acertar. */
export function oracionCompleta(ejercicio: Ejercicio): string {
  if (ejercicio.tipo === 'completar') return ejercicio.oracion.replace('___', ejercicio.respuestas[0])
  if (ejercicio.tipo === 'ordenar') return unirOracion(ejercicio.bloques.map((b) => b.texto), ejercicio.cierre)
  const palabras = ejercicio.palabras.map((p, i) => (i === ejercicio.indiceError ? ejercicio.correccion : p))
  return unirOracion(palabras, ejercicio.cierre)
}
