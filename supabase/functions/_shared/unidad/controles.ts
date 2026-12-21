import { CUENTO_DE_UNIDAD, EJERCICIOS_DE_UNIDAD, TEORIA_DE_UNIDAD, type CuentoDeUnidad, type EjercicioDeUnidad, type Unidad } from '../contenido/esquemas.ts'
import type { TemaMapa } from '../curriculo/esquema.ts'

// Controles del código sobre una unidad que armó la IA, ANTES de guardarla o mostrarla.
// El esquema (Zod) revisa la forma; esto revisa lo que el esquema no puede ver.
// Los ejercicios que fallan se descartan; si no quedan suficientes, la unidad no sirve.

/** Por tipo de ejercicio: uno para "Practicá con ayuda" y otro para "Probá sola". */
export const MINIMO_POR_TIPO = 2
/** Opciones de "Completá": con 4, acertar de casualidad es difícil. */
export const OPCIONES_COMPLETAR = 4
const TIPOS = ['completar', 'ordenar', 'encontrar-error'] as const
const ORDEN_NIVEL = { preA1: 0, A1: 1, A2: 2, B1: 3 } as const

/** Palabras que no pueden aparecer en contenido para chicos de primaria (en y es). */
const NO_APTAS = [
  'kill', 'killed', 'dead', 'die', 'blood', 'gun', 'guns', 'knife', 'war', 'beer', 'wine', 'drunk', 'cigarette',
  'drugs', 'sexy', 'kiss', 'stupid', 'idiot', 'hate', 'devil', 'monster', 'scary', 'ghost',
  'matar', 'muerto', 'muerte', 'sangre', 'pistola', 'cuchillo', 'guerra', 'cerveza', 'vino', 'borracho', 'cigarrillo',
  'droga', 'drogas', 'beso', 'estúpido', 'estupido', 'idiota', 'odio', 'diablo', 'monstruo', 'fantasma',
]

/** Pasa a minúsculas, saca tildes y signos: para comparar oraciones sin que importe la forma. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const contieneFrase = (texto: string, frase: string) => ` ${normalizar(texto)} `.includes(` ${normalizar(frase)} `)

/** La oración completa y correcta de un ejercicio, para compararla con la tarea. */
export function oracionDe(e: EjercicioDeUnidad): string {
  if (e.tipo === 'completar') return e.oracion.replace('___', e.respuestas[0])
  if (e.tipo === 'ordenar') return e.bloques.map((b) => b.texto).join(' ')
  return e.palabras.map((p, i) => (i === e.indiceError ? e.correccion : p)).join(' ')
}

/** Lo que la alumna tiene que poner: si aparece en la pista, la pista regala la respuesta. */
function respuestasDe(e: EjercicioDeUnidad): string[] {
  if (e.tipo === 'completar') return e.respuestas
  if (e.tipo === 'encontrar-error') return [e.correccion]
  return [oracionDe(e)]
}

export function pistaRegalaRespuesta(e: EjercicioDeUnidad): boolean {
  return respuestasDe(e).some((r) => contieneFrase(e.pista, r))
}

/** Palabras de gramática que una nena de primaria no entiende: la pista explica sin ellas. */
const DE_GRAMATICA_EN_PISTAS = ['to be', 'sujeto', 'auxiliar', 'tercera persona', 'conjugar', 'conjugacion', 'gramatica', 'pronombre']

/**
 * Lo que una pista no puede tener, en los dos escalones. El primero no dice la respuesta; el ejemplo del
 * segundo sí puede tenerla, pero en otra oración: la del ejercicio, nunca.
 */
export function problemaDePista(e: EjercicioDeUnidad): string | undefined {
  const textos = [e.pista, e.pistaEjemplo?.nota ?? '']
  if (pistaRegalaRespuesta(e)) return 'la pista regala la respuesta'
  if (textos.some((t) => /\.\.\.|…/.test(t))) return 'la pista termina en "...": tiene que decir todo'
  const jerga = DE_GRAMATICA_EN_PISTAS.find((p) => textos.some((t) => contieneFrase(t, p)))
  if (jerga) return `la pista usa "${jerga}", una palabra de gramática`
  const ejemplo = e.pistaEjemplo
  if (ejemplo) {
    if (ejemplo.en.includes('___')) return 'el ejemplo de la pista tiene un hueco: tiene que estar resuelto'
    if (normalizar(ejemplo.en) === normalizar(oracionDe(e))) return 'el ejemplo de la pista es la misma oración del ejercicio'
  }
  return undefined
}

/** Textos de toda la unidad, para buscar palabras no aptas. */
function textosDe(u: Pick<Unidad, 'tema' | 'estrategias'>): string[] {
  const t = u.tema
  return [
    t.titulo, t.nombreEs, t.regla, t.analogia, t.trampaDelEspanol, ...t.vocabulario,
    ...t.partes.flatMap((p) => [p.titulo, p.explicacion, ...p.ejemplos.flatMap((e) => [e.en, e.es])]),
    ...t.excepciones.flatMap((e) => [e.en, e.es]),
    ...t.erroresTipicos.flatMap((e) => [e.mal, e.bien, e.porque]),
    ...u.estrategias.flatMap((e) => [e.texto, e.ejemplo?.en ?? '', e.ejemplo?.es ?? '']),
  ]
}

function textosDeEjercicio(e: EjercicioDeUnidad): string[] {
  return [oracionDe(e), e.pista, e.traduccion, e.pistaEjemplo?.en ?? '', e.pistaEjemplo?.es ?? '', e.pistaEjemplo?.nota ?? '']
}

export function palabraNoApta(textos: string[]): string | undefined {
  const palabras = new Set(textos.flatMap((t) => normalizar(t).split(' ')))
  return NO_APTAS.find((p) => palabras.has(normalizar(p)))
}

/**
 * ¿Es esta oración del cuento una de la tarea? Las de la tarea vienen con huecos (___): se aceptan
 * con cualquier cosa corta en el hueco, para encontrar también la oración ya resuelta.
 */
export function copiaDeLaTarea(oracion: string, oracionesDeLaTarea: string[]): boolean {
  const cuento = normalizar(oracion)
  return oracionesDeLaTarea.some((t) => {
    const partes = t.split(/_{2,}/).map((p) => normalizar(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    if (partes.join('').trim().length === 0) return false
    return new RegExp(`^${partes.join(' ?[a-z0-9\' ]{0,25} ?')}$`).test(cuento)
  })
}

/** Palabras que no ayudan a ubicar una respuesta en el cuento. */
const VACIAS = new Set(['the', 'and', 'yes', 'not', 'are', 'is', 'has', 'have', 'does', 'his', 'her', 'its', 'with', 'for'])

/** En las preguntas de opciones, la respuesta correcta tiene que estar en la oración que se cita. */
function respuestaEnLaOracion(c: CuentoDeUnidad): string | undefined {
  for (const [i, p] of c.preguntas.entries()) {
    if (p.tipo !== 'opciones') continue
    const oracion = new Set(normalizar(c.oraciones[p.oracion].en).split(' '))
    const clave = normalizar(p.opciones[p.correcta])
      .split(' ')
      .filter((w) => w.length >= 3 && !VACIAS.has(w))
    if (clave.length && !clave.some((w) => oracion.has(w))) return `la respuesta de la pregunta ${i + 1} no está en la oración que cita`
  }
}

/**
 * Revisa el cuento que escribió la IA. El código le pone id, tema y nivel (la IA no los decide).
 * Devuelve el cuento limpio o el motivo por el que no sirve; un cuento que no sirve no tira la unidad.
 */
export function controlarCuento(
  datos: unknown,
  unidad: Pick<Unidad, 'tema'>,
  oracionesDeLaTarea: string[],
): { cuento: CuentoDeUnidad } | { motivo: string } {
  if (typeof datos !== 'object' || datos === null) return { motivo: 'no vino' }
  const forma = CUENTO_DE_UNIDAD.safeParse({ ...datos, id: `cuento-${unidad.tema.id}`, tema: unidad.tema.id, nivel: unidad.tema.nivel })
  if (!forma.success) return { motivo: forma.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }
  const c = forma.data
  const textos = [
    c.titulo, c.tituloEs, ...c.oraciones.flatMap((o) => [o.en, o.es]), ...c.glosario.map((g) => g.es),
    ...c.preguntas.flatMap((p) => (p.tipo === 'opciones' ? [p.pregunta, p.preguntaEs, ...p.opciones] : [p.afirmacion, p.afirmacionEs])),
  ]
  const noApta = palabraNoApta(textos)
  if (noApta) return { motivo: `usa "${noApta}", que no es apta para chicos` }
  const copiada = c.oraciones.find((o) => copiaDeLaTarea(o.en, oracionesDeLaTarea))
  if (copiada) return { motivo: `copia una oración de la tarea: "${copiada.en}"` }
  const sinRespuesta = respuestaEnLaOracion(c)
  if (sinRespuesta) return { motivo: sinRespuesta }
  return { cuento: c }
}

export type ResultadoControl =
  | { ok: true; unidad: Unidad; descartados: string[] }
  | { ok: false; problemas: string[] }

type Contexto = {
  /** Mapa del currículo: el tema tiene que existir ahí. */
  mapa: TemaMapa[]
  /** El tema que se detectó al leer la tarea. */
  temaEsperado: string
  /** Oraciones de los ejercicios de la tarea (sin resolver): la unidad no las puede reusar. */
  oracionesDeLaTarea: string[]
  /** Si el adulto eligió otro nivel para el tema: la unidad tiene que ser de ese y no del del mapa. */
  nivelEsperado?: Unidad['tema']['nivel']
  /** Palabras de la tarea: los ejemplos y los ejercicios tienen que usarlas (la unidad es sobre la tarea). */
  vocabularioDeLaTarea?: string[]
}

/** Palabras que no dicen de qué trata la tarea: no cuentan para saber si la unidad usa su vocabulario. */
const SIN_CONTENIDO = new Set(['the', 'and', 'you', 'your', 'his', 'her', 'its', 'our', 'their', 'are', 'is', 'am', 'do', 'does', 'for', 'with'])

/** Cuántas oraciones tienen que usar el vocabulario de la tarea: una de cada tres, como mínimo. */
const PARTE_CON_VOCABULARIO = 1 / 3

/** Las raíces de las palabras de la tarea ("brush my teeth" → brush, teeth). Con menos de 4, no se controla. */
function raicesDeLaTarea(vocabulario: string[]): string[] {
  const raices = new Set(
    vocabulario
      .flatMap((v) => normalizar(v).split(' '))
      .filter((p) => p.length >= 3 && !SIN_CONTENIDO.has(p))
      .map((p) => p.replace(/(ies|es|s)$/, '').slice(0, 6)),
  )
  return raices.size >= 4 ? [...raices] : []
}

/** Si la oración usa alguna palabra de la tarea, también conjugada (brush → brushes, study → studies). */
function usaLaTarea(oracion: string, raices: string[]): boolean {
  const prefijos = raices.map((r) => (r.length >= 4 ? r.slice(0, -1) : r))
  return normalizar(oracion)
    .split(' ')
    .some((p) => prefijos.some((r) => p.startsWith(r)))
}

const problemasDeForma = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
  error.issues.map((i) => `${i.path.map(String).join('.')}: ${i.message}`)

/** Si menos de un tercio de las oraciones usa el vocabulario de la tarea, el problema para el reintento. */
function problemaDeVocabulario(que: string, oraciones: string[], ctx: Contexto): string | undefined {
  const raices = raicesDeLaTarea(ctx.vocabularioDeLaTarea ?? [])
  if (!raices.length) return
  const usan = oraciones.filter((o) => usaLaTarea(o, raices)).length
  if (usan >= Math.ceil(oraciones.length * PARTE_CON_VOCABULARIO)) return
  return `Solo ${usan} de ${oraciones.length} ${que} usan el vocabulario de la tarea (${(ctx.vocabularioDeLaTarea ?? []).slice(0, 12).join(', ')}): la unidad tiene que tratar de la tarea.`
}

/** Cuántas palabras más, en promedio, tienen que tener los de desafío que los fáciles. */
const PALABRAS_QUE_SUBE = 1.5
const palabrasDeEjercicio = (e: EjercicioDeUnidad) => normalizar(oracionDe(e)).split(' ').length

/** Si las oraciones no se alargan de un escalón al otro, el problema para pedir una mejora. */
function problemaDeDificultad(ejercicios: EjercicioDeUnidad[]): string | undefined {
  const promedios = [1, 2, 3].map((d) => {
    const largos = ejercicios.filter((e) => e.dificultad === d).map(palabrasDeEjercicio)
    return largos.length ? largos.reduce((a, b) => a + b, 0) / largos.length : 0
  })
  const [facil, medio, desafio] = promedios
  if (promedios.includes(0)) return 'Tiene que haber ejercicios de las tres dificultades (1, 2 y 3).'
  if (facil < medio && medio < desafio && desafio - facil >= PALABRAS_QUE_SUBE) return
  return `Las oraciones no se alargan con la dificultad: en promedio tienen ${promedios.map((p) => p.toFixed(1)).join(', ')} palabras en las dificultades 1, 2 y 3. Acortá las fáciles y alargá las de desafío.`
}

export type Teoria = Pick<Unidad, 'tema' | 'estrategias'>
/** mejorable: sirve, pero conviene pedirlo una vez más con estos problemas; si no mejora, se usa igual. */
export type ResultadoParte<T> = { ok: true; valor: T; descartados: string[]; mejorable?: string[] } | { ok: false; problemas: string[] }

/** Primer paso del armado: el tema (teoría y ejemplos) y las ayudas de "¿No entendí?". */
export function controlarTeoria(datos: unknown, ctx: Contexto): ResultadoParte<Teoria> {
  const forma = TEORIA_DE_UNIDAD.safeParse(datos)
  if (!forma.success) return { ok: false, problemas: problemasDeForma(forma.error) }
  const { tema, estrategias } = forma.data
  const problemas: string[] = []

  // Tema y nivel: tienen que coincidir con el mapa (la IA no inventa temas ni niveles).
  const enMapa = ctx.mapa.find((t) => t.id === tema.id)
  if (!enMapa) problemas.push(`El tema "${tema.id}" no está en el mapa del currículo.`)
  else if (tema.nivel !== (ctx.nivelEsperado ?? enMapa.nivel)) problemas.push(`El nivel de "${enMapa.id}" es ${ctx.nivelEsperado ?? enMapa.nivel}, no ${tema.nivel}.`)
  if (tema.id !== ctx.temaEsperado) problemas.push(`La unidad tiene que ser del tema "${ctx.temaEsperado}", no "${tema.id}".`)

  const noApta = palabraNoApta(textosDe({ tema, estrategias }))
  if (noApta) problemas.push(`La explicación usa "${noApta}", que no es apta para chicos.`)
  const vocabulario = problemaDeVocabulario('ejemplos', tema.partes.flatMap((p) => p.ejemplos.map((e) => e.en)), ctx)
  if (vocabulario) problemas.push(vocabulario)
  if (problemas.length) return { ok: false, problemas }

  return { ok: true, valor: { tema, estrategias: estrategias.filter((e) => e.tema === tema.id) }, descartados: [] }
}

/**
 * Segundo paso: los ejercicios, sobre la teoría ya controlada. Los que fallan se descartan, con el motivo.
 * Salen ordenados de más fácil a más difícil: la Misión usa los primeros con ayuda y los últimos sola.
 */
export function controlarEjercicios(datos: unknown, tema: Unidad['tema'], ctx: Contexto): ResultadoParte<EjercicioDeUnidad[]> {
  const forma = EJERCICIOS_DE_UNIDAD.safeParse(datos)
  if (!forma.success) return { ok: false, problemas: problemasDeForma(forma.error) }
  const problemas: string[] = []

  const tarea = new Set(ctx.oracionesDeLaTarea.map(normalizar))
  const partes = new Set(tema.partes.map((p) => p.id))
  const ids = new Set<string>()
  const descartados: string[] = []
  const ejercicios = forma.data.ejercicios.filter((e) => {
    const motivo =
      ids.has(e.id) ? 'id repetido'
      : e.tema !== tema.id ? 'es de otro tema'
      : !partes.has(e.parte) ? `la parte "${e.parte}" no existe`
      : ORDEN_NIVEL[e.nivel] > ORDEN_NIVEL[tema.nivel] ? 'es de un nivel más alto que el tema'
      : e.tipo === 'completar' && e.opciones.length !== OPCIONES_COMPLETAR ? `tiene que tener ${OPCIONES_COMPLETAR} opciones`
      : problemaDePista(e) ? problemaDePista(e)
      : !e.pistaEjemplo ? 'falta el ejemplo de la pista (pistaEjemplo)'
      : !e.dificultad ? 'falta la dificultad (1, 2 o 3)'
      : tarea.has(normalizar(oracionDe(e))) || tarea.has(normalizar(e.pistaEjemplo.en)) ? 'copia una oración de la tarea'
      : palabraNoApta(textosDeEjercicio(e)) ? 'usa una palabra no apta para chicos'
      : undefined
    ids.add(e.id)
    if (motivo) descartados.push(`${e.id}: ${motivo}`)
    return !motivo
  })

  // La unidad es sobre la tarea: sus ejercicios usan su vocabulario.
  const vocabulario = problemaDeVocabulario('ejercicios', ejercicios.map(oracionDe), ctx)
  if (vocabulario) problemas.push(vocabulario)
  for (const tipo of TIPOS) {
    const cuantos = ejercicios.filter((e) => e.tipo === tipo).length
    if (cuantos < MINIMO_POR_TIPO) problemas.push(`Faltan ejercicios válidos de tipo "${tipo}" (hay ${cuantos}, hacen falta ${MINIMO_POR_TIPO}).`)
  }
  if (problemas.length) return { ok: false, problemas: [...problemas, ...descartados.map((d) => `Descartado ${d}`)] }
  const ordenados = ejercicios.toSorted((a, b) => a.dificultad! - b.dificultad! || palabrasDeEjercicio(a) - palabrasDeEjercicio(b))
  const dificultad = problemaDeDificultad(ordenados)
  return { ok: true, valor: ordenados, descartados, ...(dificultad && { mejorable: [dificultad] }) }
}

/**
 * Revisa una unidad entera (todavía sin validar): teoría, ejercicios y cuento, con los mismos controles
 * que se usan paso a paso al armarla. Devuelve la versión limpia o la lista de problemas.
 */
export function controlarUnidad(datos: unknown, ctx: Contexto): ResultadoControl {
  const { ejercicios: crudos, cuento: cuentoCrudo, ...resto } = typeof datos === 'object' && datos !== null ? (datos as Record<string, unknown>) : {}
  const teoria = controlarTeoria(typeof datos === 'object' && datos !== null ? resto : datos, ctx)
  if (!teoria.ok) return teoria
  const ejercicios = controlarEjercicios({ ejercicios: crudos }, teoria.valor.tema, ctx)
  if (!ejercicios.ok) return ejercicios
  const descartados = [...ejercicios.descartados]
  const cuento = controlarCuento(cuentoCrudo, teoria.valor, ctx.oracionesDeLaTarea)
  if ('motivo' in cuento) descartados.push(`cuento: ${cuento.motivo}`)
  return { ok: true, unidad: { ...teoria.valor, ejercicios: ejercicios.valor, ...('cuento' in cuento && { cuento: cuento.cuento }) }, descartados }
}
