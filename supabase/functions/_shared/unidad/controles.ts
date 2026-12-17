import { CUENTO_DE_UNIDAD, UNIDAD, type CuentoDeUnidad, type EjercicioDeUnidad, type Unidad } from '../contenido/esquemas.ts'
import type { TemaMapa } from '../curriculo/esquema.ts'

// Controles del código sobre una unidad que armó la IA, ANTES de guardarla o mostrarla.
// El esquema (Zod) revisa la forma; esto revisa lo que el esquema no puede ver.
// Los ejercicios que fallan se descartan; si no quedan suficientes, la unidad no sirve.

/** Por tipo de ejercicio: uno para "Practicá con ayuda" y otro para "Probá sola". */
export const MINIMO_POR_TIPO = 2
const TIPOS = ['completar', 'ordenar', 'encontrar-error'] as const
const ORDEN_NIVEL = { preA1: 0, A1: 1, A2: 2 } as const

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

/** Textos de toda la unidad, para buscar palabras no aptas. */
function textosDe(u: Unidad): string[] {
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
  return [oracionDe(e), e.pista, e.traduccion]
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

/**
 * Revisa una unidad (todavía sin validar) y devuelve la versión limpia o la lista de problemas,
 * escrita para mandársela a la IA en el reintento.
 */
export function controlarUnidad(datos: unknown, ctx: Contexto): ResultadoControl {
  // El cuento se revisa aparte: si falla, la unidad sigue sin él.
  const { cuento: cuentoCrudo, ...resto } = typeof datos === 'object' && datos !== null ? (datos as Record<string, unknown>) : {}
  const forma = UNIDAD.safeParse(typeof datos === 'object' && datos !== null ? resto : datos)
  if (!forma.success) return { ok: false, problemas: forma.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }
  const unidad = forma.data
  const problemas: string[] = []

  // Tema y nivel: tienen que coincidir con el mapa (la IA no inventa temas ni niveles).
  const enMapa = ctx.mapa.find((t) => t.id === unidad.tema.id)
  if (!enMapa) problemas.push(`El tema "${unidad.tema.id}" no está en el mapa del currículo.`)
  else if (unidad.tema.nivel !== (ctx.nivelEsperado ?? enMapa.nivel))
    problemas.push(`El nivel de "${enMapa.id}" es ${ctx.nivelEsperado ?? enMapa.nivel}, no ${unidad.tema.nivel}.`)
  if (unidad.tema.id !== ctx.temaEsperado) problemas.push(`La unidad tiene que ser del tema "${ctx.temaEsperado}", no "${unidad.tema.id}".`)

  const noApta = palabraNoApta(textosDe(unidad))
  if (noApta) problemas.push(`La explicación usa "${noApta}", que no es apta para chicos.`)

  // Ejercicios: se descartan los que fallan, con el motivo.
  const tarea = new Set(ctx.oracionesDeLaTarea.map(normalizar))
  const partes = new Set(unidad.tema.partes.map((p) => p.id))
  const ids = new Set<string>()
  const descartados: string[] = []
  const ejercicios = unidad.ejercicios.filter((e) => {
    const motivo =
      ids.has(e.id) ? 'id repetido'
      : e.tema !== unidad.tema.id ? 'es de otro tema'
      : !partes.has(e.parte) ? `la parte "${e.parte}" no existe`
      : ORDEN_NIVEL[e.nivel] > ORDEN_NIVEL[unidad.tema.nivel] ? 'es de un nivel más alto que el tema'
      : pistaRegalaRespuesta(e) ? 'la pista regala la respuesta'
      : tarea.has(normalizar(oracionDe(e))) ? 'copia una oración de la tarea'
      : palabraNoApta(textosDeEjercicio(e)) ? 'usa una palabra no apta para chicos'
      : undefined
    ids.add(e.id)
    if (motivo) descartados.push(`${e.id}: ${motivo}`)
    return !motivo
  })

  // La unidad es sobre la tarea: sus ejemplos y ejercicios usan su vocabulario.
  const raices = raicesDeLaTarea(ctx.vocabularioDeLaTarea ?? [])
  if (raices.length) {
    const listas = { ejemplos: unidad.tema.partes.flatMap((p) => p.ejemplos.map((e) => e.en)), ejercicios: ejercicios.map(oracionDe) }
    for (const [que, lista] of Object.entries(listas)) {
      const usan = lista.filter((o) => usaLaTarea(o, raices)).length
      if (usan < Math.ceil(lista.length * PARTE_CON_VOCABULARIO))
        problemas.push(
          `Solo ${usan} de ${lista.length} ${que} usan el vocabulario de la tarea (${(ctx.vocabularioDeLaTarea ?? []).slice(0, 12).join(', ')}): la unidad tiene que tratar de la tarea.`,
        )
    }
  }

  for (const tipo of TIPOS) {
    const cuantos = ejercicios.filter((e) => e.tipo === tipo).length
    if (cuantos < MINIMO_POR_TIPO) problemas.push(`Faltan ejercicios válidos de tipo "${tipo}" (hay ${cuantos}, hacen falta ${MINIMO_POR_TIPO}).`)
  }
  if (problemas.length) return { ok: false, problemas: [...problemas, ...descartados.map((d) => `Descartado ${d}`)] }

  const estrategias = unidad.estrategias.filter((e) => e.tema === unidad.tema.id)
  const cuento = controlarCuento(cuentoCrudo, unidad, ctx.oracionesDeLaTarea)
  if ('motivo' in cuento) descartados.push(`cuento: ${cuento.motivo}`)
  return { ok: true, unidad: { ...unidad, ejercicios, estrategias, ...('cuento' in cuento && { cuento: cuento.cuento }) }, descartados }
}
