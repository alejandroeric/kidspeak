import {
  CUENTOS,
  EJERCICIOS,
  ESTRATEGIAS,
  TEMAS,
  type CuentoDeUnidad,
  type EjercicioDeUnidad,
  type EstrategiaDeUnidad,
  type IdTema,
  type MaterialExtra,
  type PreguntaCuento,
  type Tema,
  type TemaDeUnidad,
  type Unidad,
} from '@/contenido'
import { prerrequisitosDe } from '@/contenido/grafo'
import { temaPreparadoCercano } from '../../supabase/functions/_shared/curriculo/index.ts'

// Lógica de la Misión, sin pantallas: qué estaciones tiene, qué ejercicios van en cada una
// y cómo se corrige cada tipo. Todo calculado por el código, sin IA.

export type TipoEstacion = 'explora' | 'mira' | 'practica' | 'repaso' | 'proba' | 'cuento' | 'tarea'

export type Estacion = {
  id: string
  tipo: TipoEstacion
  titulo: string
  tema: string
  ejercicios: EjercicioDeUnidad[]
}

/** Ejercicios, ayudas y temas de donde sale la Misión: lo preparado, más lo de la unidad si es generada. */
export type Banco = { ejercicios: readonly EjercicioDeUnidad[]; estrategias: readonly EstrategiaDeUnidad[]; temas: readonly TemaDeUnidad[] }
export const BANCO_PREPARADO: Banco = { ejercicios: EJERCICIOS, estrategias: ESTRATEGIAS, temas: TEMAS }

/** Un tema preparado (los 6 escritos a mano) o uno de una unidad que armó el servidor. Sin cuento, no hay estación de cuento. */
export type Mision = {
  tema: TemaDeUnidad
  estaciones: Estacion[]
  banco: Banco
  cuento?: CuentoDeUnidad
  /** Los ejercicios de donde salen las estaciones, para repartirlos distinto al repasar. */
  propios: readonly EjercicioDeUnidad[]
  /** Lo nuevo para repasar (material extra), si ya se armó. `tandas`: las preguntas del cuento, primero las de siempre. */
  extra?: { id: string; ejercicios: readonly EjercicioDeUnidad[]; tandas: readonly PreguntaCuento[][] }
}

const TIPOS_EJERCICIO = ['completar', 'ordenar', 'encontrar-error'] as const

/** Ejercicios de cada tipo por estación: con una unidad de 18 (seis por tipo), 9 en "Practicá con ayuda" y 9 en "Probá sola". */
export const POR_TIPO = 3

/** La lista empezando desde otro lugar: con 1, el primero pasa al final. */
const correr = <T>(lista: readonly T[], n: number): T[] => {
  const desde = lista.length ? n % lista.length : 0
  return [...lista.slice(desde), ...lista.slice(0, desde)]
}

/**
 * Ejercicios de un tema para una vuelta (0: con ayuda, 1: sola, 2: repaso): de cada tipo, la mitad de los que hay
 * (hasta POR_TIPO), intercalados (completar, ordenar, error, completar...). Si una vuelta se queda sin, repite uno.
 * Los de una unidad con dificultad vienen de más fácil a más difícil: "Probá sola" usa los últimos.
 * `repeticion`: al repasar un tema terminado, corre el orden (dentro de cada dificultad) para que no toquen los mismos.
 */
function vueltaDeEjercicios(ejercicios: readonly EjercicioDeUnidad[], tema: string, vuelta: number, repeticion = 0): EjercicioDeUnidad[] {
  const porTipo = correr(TIPOS_EJERCICIO, repeticion).map((tipo) => {
    const todos = ejercicios.filter((e) => e.tema === tema && e.tipo === tipo)
    const delTipo = [undefined, 1, 2, 3].flatMap((d) =>
      correr(
        todos.filter((e) => e.dificultad === d),
        repeticion,
      ),
    )
    if (!delTipo.length) return []
    const k = Math.max(1, Math.min(POR_TIPO, Math.floor(delTipo.length / 2)))
    const tocan = vuelta === 1 && delTipo[0].dificultad ? delTipo.slice(-k) : delTipo.slice(vuelta * k, (vuelta + 1) * k)
    return tocan.length ? tocan : [delTipo[vuelta % delTipo.length]]
  })
  const largo = Math.max(...porTipo.map((l) => l.length))
  return Array.from({ length: largo }, (_, i) => porTipo.flatMap((l) => (l[i] ? [l[i]] : []))).flat()
}

export function temaPorId(id: IdTema): Tema {
  const tema = TEMAS.find((t) => t.id === id)
  if (!tema) throw new Error(`No existe el tema ${id}`)
  return tema
}

export const esTemaPreparado = (id: string): id is IdTema => TEMAS.some((t) => t.id === id)

/**
 * El tema preparado anterior, para repasar o para empezar por algo más fácil: en los preparados,
 * el prerrequisito más cercano; en los generados, el preparado más próximo según el mapa.
 */
export function temaAnteriorPreparado(id: string): IdTema | undefined {
  const previo = esTemaPreparado(id) ? prerrequisitosDe(id, TEMAS).at(-1) : temaPreparadoCercano(id, undefined, false)
  return previo && esTemaPreparado(previo) ? previo : undefined
}

/** Los ejercicios de las estaciones salen de "ejercicios" (en una unidad, solo los suyos); el banco es para ayudas y repasos. */
function misionCon(tema: TemaDeUnidad, banco: Banco, cuento?: CuentoDeUnidad, ejercicios = banco.ejercicios): Mision {
  const id = tema.id
  return {
    tema,
    banco,
    cuento,
    propios: ejercicios,
    estaciones: [
      { id: 'explora', tipo: 'explora', titulo: 'Explorá', tema: id, ejercicios: [] },
      { id: 'mira', tipo: 'mira', titulo: 'Escuchá y mirá', tema: id, ejercicios: [] },
      { id: 'practica', tipo: 'practica', titulo: 'Practicá con ayuda', tema: id, ejercicios: vueltaDeEjercicios(ejercicios, id, 0) },
      { id: 'proba', tipo: 'proba', titulo: 'Probá sola', tema: id, ejercicios: vueltaDeEjercicios(ejercicios, id, 1) },
      ...(cuento ? [{ id: 'cuento', tipo: 'cuento' as const, titulo: 'Cuento', tema: id, ejercicios: [] }] : []),
      { id: 'tarea', tipo: 'tarea', titulo: 'Volvé a tu tarea', tema: id, ejercicios: [] },
    ],
  }
}

/** Suma a la Misión el material nuevo de su tema. Se usa al repasar (conVuelta) y en los juegos; la primera vez no cambia nada. */
export function conExtra(mision: Mision, extra?: { id: string; material: MaterialExtra }): Mision {
  if (!extra) return mision
  const { ejercicios, preguntas } = extra.material
  return {
    ...mision,
    banco: { ...mision.banco, ejercicios: [...ejercicios, ...mision.banco.ejercicios] },
    extra: { id: extra.id, ejercicios, tandas: mision.cuento ? [mision.cuento.preguntas, ...preguntas] : [] },
  }
}

/** Con qué nombre se cuentan las vueltas de repaso: al llegar material nuevo se empieza de cero, así lo nuevo sale primero. */
export const claveDeVuelta = (mision: Mision) => mision.extra?.id ?? mision.tema.id

/**
 * La misma Misión para otra vuelta de repaso (1, 2, 3...): los ejercicios en otro orden y repartidos distinto entre
 * "Practicá con ayuda" y "Probá sola". Con material extra, una vuelta trae los nuevos y la siguiente los de siempre,
 * y el cuento va pasando por sus tandas de preguntas.
 */
export function conVuelta(mision: Mision, vuelta: number): Mision {
  const { extra, cuento } = mision
  const hayNuevos = Boolean(extra?.ejercicios.length)
  const ejercicios = hayNuevos && vuelta % 2 === 1 ? extra!.ejercicios : mision.propios
  const repeticion = hayNuevos ? Math.floor(vuelta / 2) : vuelta
  const estaciones = mision.estaciones.map((e) =>
    e.tipo === 'practica' || e.tipo === 'proba'
      ? { ...e, ejercicios: vueltaDeEjercicios(ejercicios, mision.tema.id, e.tipo === 'practica' ? 0 : 1, repeticion) }
      : e,
  )
  const preguntas = extra?.tandas.length ? extra.tandas[vuelta % extra.tandas.length] : cuento?.preguntas
  return { ...mision, estaciones, ...(cuento && preguntas && { cuento: { ...cuento, preguntas } }) }
}

export function armarMision(id: IdTema): Mision {
  return misionCon(
    temaPorId(id),
    BANCO_PREPARADO,
    CUENTOS.find((c) => c.tema === id),
  )
}

/**
 * Misión de una unidad generada. Su banco suma lo preparado, para el repaso del tema anterior; pero los
 * ejercicios y la explicación son los de la unidad, aunque el tema sea uno de los escritos a mano: la tarea manda.
 */
export function armarMisionDeUnidad(unidad: Unidad): Mision {
  return misionCon(
    unidad.tema,
    {
      ejercicios: [...unidad.ejercicios, ...EJERCICIOS],
      estrategias: [...unidad.estrategias, ...ESTRATEGIAS],
      temas: [unidad.tema, ...TEMAS.filter((t) => t.id !== unidad.tema.id)],
    },
    unidad.cuento,
    unidad.ejercicios,
  )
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
  const previo = temaAnteriorPreparado(mision.tema.id)
  if (!previo) return mision
  const repaso: Estacion = {
    id: 'repaso',
    tipo: 'repaso',
    titulo: `Repaso: ${temaPorId(previo).titulo}`,
    tema: previo,
    ejercicios: vueltaDeEjercicios(BANCO_PREPARADO.ejercicios, previo, 2).slice(0, 2),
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
/** Misma raíz, otra terminación: play / plays / playing / played, go / goes. */
export function otraFormaDe(a: string, b: string): boolean {
  const [corta, larga] = a.length < b.length ? [a, b] : [b, a]
  return corta.length >= 2 && larga.startsWith(corta) && /^(s|es|ing|ed|d)$/.test(larga.slice(corta.length))
}

/** Las formas de to be: entre sí son "otra forma de la misma palabra" (la negación de la correcta se saca aparte). */
const TO_BE = ['am', 'is', 'are', 'be', "isn't", "aren't"]

const palabrasDe = (e: EjercicioDeUnidad): string[] =>
  e.tipo === 'completar'
    ? [...e.opciones, ...e.respuestas]
    : e.tipo === 'encontrar-error'
      ? [...e.palabras, e.correccion]
      : e.bloques.flatMap((b) => b.texto.split(' '))

/** La palabra de antes y la de después del hueco (o de la palabra con error), para comparar oraciones. */
function contextoDelHueco(e: EjercicioDeUnidad): string | undefined {
  // am, is y are cuentan igual: "is ___ the" y "are ___ the" son el mismo lugar para una preposición.
  const comoPalabra = (p: string) => (TO_BE.includes(p) ? 'be' : p)
  const palabras = (t: string) =>
    t
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => comoPalabra(normalizar(p.replace(/[.,!?]/g, ''))))
  if (e.tipo === 'completar') {
    const [antes, despues] = e.oracion.split('___')
    return `${palabras(antes).at(-1) ?? ''}|${palabras(despues)[0] ?? ''}`
  }
  if (e.tipo === 'encontrar-error') {
    const p = e.palabras.map((x) => comoPalabra(normalizar(x)))
    return `${p[e.indiceError - 1] ?? ''}|${p[e.indiceError + 1] ?? ''}`
  }
  return undefined
}

/**
 * Las 4 opciones para corregir la palabra equivocada: la correcta y 3 que se le parecen.
 * Primero otras formas de la misma palabra que aparezcan en el banco (plays → play, playing);
 * después palabras del mismo tema que el contenido ya usa como respuesta equivocada (las opciones
 * incorrectas de completar y las palabras con error), salvo las que son correctas en otro ejercicio
 * con las mismas palabras alrededor: así ninguna opción puede ser también correcta.
 * Nunca la palabra equivocada de la oración. Sin azar: el mismo ejercicio muestra siempre las mismas.
 */
export function opcionesDeCorreccion(
  ejercicio: Extract<EjercicioDeUnidad, { tipo: 'encontrar-error' }>,
  banco: readonly EjercicioDeUnidad[] = BANCO_PREPARADO.ejercicios,
): string[] {
  const malo = normalizar(ejercicio.palabras[ejercicio.indiceError])
  const bueno = normalizar(ejercicio.correccion)
  // La forma contraria también podría ir bien (hasn't / has, can / can't): nunca como opción.
  const sinNegar = (o: string) => (o === "can't" ? 'can' : o.replace(/n't$/, ''))
  const util = (o: string) => /^[a-z']+$/.test(o) && o !== bueno && o !== malo && sinNegar(o) !== sinNegar(bueno)
  const porLargo = (lista: string[]) =>
    lista.sort((a, b) => Math.abs(a.length - bueno.length) - Math.abs(b.length - bueno.length) || a.localeCompare(b))

  const todas = [...new Set(banco.flatMap(palabrasDe).map(normalizar))]
  const deToBe = TO_BE.includes(bueno) ? TO_BE : []
  const formas = porLargo([...new Set([...todas, ...deToBe])].filter((o) => util(o) && (otraFormaDe(o, bueno) || deToBe.includes(o))))
  const delTema = banco
    .filter((e) => e.tema === ejercicio.tema)
    .flatMap((e) =>
      e.tipo === 'completar' ? e.opciones.filter((o) => !e.respuestas.includes(o)) : e.tipo === 'encontrar-error' ? [e.palabras[e.indiceError]] : [],
    )
  // Lo que en otro ejercicio del tema es correcto con las mismas palabras alrededor del hueco
  // podría ir bien también acá ("is ___ the table": under). Con otras palabras alrededor, no ("in front ___").
  const alrededor = contextoDelHueco(ejercicio)
  const correctasAca = new Set(
    banco
      .filter((e) => e.tema === ejercicio.tema && contextoDelHueco(e) === alrededor)
      .flatMap((e) => (e.tipo === 'completar' ? e.respuestas : e.tipo === 'encontrar-error' ? [e.correccion] : []))
      .map(normalizar),
  )
  const parecidas = porLargo([...new Set(delTema.map(normalizar))].filter((o) => util(o) && !correctasAca.has(o)))

  const distractores = [...new Set([...formas, ...parecidas])].slice(0, 3)
  // Si la correcta va en mayúscula (principio de oración), las otras también: que no se delate.
  const mayuscula = /^[A-Z]/.test(ejercicio.correccion)
  const comoLaCorrecta = (o: string) => (mayuscula ? o[0].toUpperCase() + o.slice(1) : o)
  return ordenEstable([ejercicio.correccion, ...distractores.map(comoLaCorrecta)], ejercicio.id)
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
/** Ejemplos grandes de "Escuchá y mirá". */
export const EJEMPLOS_MIRA = 6

/** Los ejemplos de "Escuchá y mirá": uno de cada parte por vuelta, así se ven todas las partes del tema. */
export function ejemplosParaMirar(tema: TemaDeUnidad): TemaDeUnidad['partes'][number]['ejemplos'] {
  const vueltas = Math.max(...tema.partes.map((p) => p.ejemplos.length))
  return Array.from({ length: vueltas }, (_, i) => tema.partes.flatMap((p) => (p.ejemplos[i] ? [p.ejemplos[i]] : [])))
    .flat()
    .slice(0, EJEMPLOS_MIRA)
}

/** Opciones de "Completá": siempre 4, así acertar de casualidad es difícil. */
export const OPCIONES_COMPLETAR = 4

/**
 * Las opciones de un "Completá". Las unidades nuevas ya traen 4; a las viejas (o con menos) se les suman
 * opciones de otros "Completá" del mismo tema que acá no pueden ir bien (no son respuesta de un ejercicio
 * con las mismas palabras alrededor del hueco). Lo calcula el código, sin IA.
 */
export function opcionesDeCompletar(
  ejercicio: Extract<EjercicioDeUnidad, { tipo: 'completar' }>,
  banco: readonly EjercicioDeUnidad[] = BANCO_PREPARADO.ejercicios,
): string[] {
  if (ejercicio.opciones.length >= OPCIONES_COMPLETAR) return ejercicio.opciones
  const alrededor = contextoDelHueco(ejercicio)
  const delTema = banco.filter((e): e is typeof ejercicio => e.tema === ejercicio.tema && e.tipo === 'completar' && e.id !== ejercicio.id)
  const noVan = new Set(
    [...ejercicio.respuestas, ...ejercicio.opciones, ...delTema.filter((e) => contextoDelHueco(e) === alrededor).flatMap((e) => e.respuestas)].map(
      normalizar,
    ),
  )
  const extra: string[] = []
  for (const o of delTema.flatMap((e) => [...e.opciones, ...e.respuestas])) {
    if (ejercicio.opciones.length + extra.length >= OPCIONES_COMPLETAR) break
    if (noVan.has(normalizar(o))) continue
    noVan.add(normalizar(o))
    extra.push(o)
  }
  return [...ejercicio.opciones, ...extra]
}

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
export function oracionCompleta(ejercicio: EjercicioDeUnidad): string {
  if (ejercicio.tipo === 'completar') return ejercicio.oracion.replace('___', ejercicio.respuestas[0])
  if (ejercicio.tipo === 'ordenar')
    return unirOracion(
      ejercicio.bloques.map((b) => b.texto),
      ejercicio.cierre,
    )
  const palabras = ejercicio.palabras.map((p, i) => (i === ejercicio.indiceError ? ejercicio.correccion : p))
  return unirOracion(palabras, ejercicio.cierre)
}
