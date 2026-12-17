import { z } from 'zod'
import { NIVEL, type Unidad } from '../contenido/esquemas.ts'
import { MAPA, PEDAGOGIA_BASE, temaPreparadoCercano, type TemaMapa } from '../curriculo/index.ts'
import { ErrorIA, type MotivoError, type PedidoIA, type ProveedorIA } from '../ia/proveedor.ts'
import { anonimizar } from './anonimizar.ts'
import { controlarCuento, controlarEjercicios, controlarTeoria } from './controles.ts'

// Arma la unidad de estudio a partir de lo que cargó la alumna. Sin Deno ni Supabase: recibe todo
// lo de afuera (IA, caché, tope) como dependencias, así se prueba entero con la IA falsa.
//
//   1. Saca nombres propios del texto (código).
//   2. Si esta misma carga ya se armó, la devuelve de la caché: no llama a la IA ni cuenta para el tope.
//   3. Cuenta la carga para el tope diario; si se pasó, responde con amabilidad.
//   4. La IA lee la tarea: tema del mapa, vocabulario y oraciones (que la unidad no puede copiar).
//   5. La IA arma la unidad con la situación y el vocabulario de la tarea, también en los 6 temas escritos
//      a mano: la tarea manda. El código la controla y, si falla, reintenta una vez con los problemas.
//   6. Si tampoco sale y el tema es de los 6 escritos a mano, se usa ese contenido como respaldo.

/** Cada uno tiene su tope diario: las tareas (caras) y las ayudas nuevas (casi gratis). */
export type TipoTope = 'tarea' | 'ayuda'

export type Dependencias = {
  ia: ProveedorIA
  cache: {
    leer: (clave: string) => Promise<unknown | null>
    guardar: (clave: string, tipo: 'armar-unidad' | 'ayuda-nueva', respuesta: unknown) => Promise<void>
  }
  /** Suma una carga del día; false si ya se llegó al tope. */
  sumarLlamada: (tipo: TipoTope) => Promise<boolean>
  /** SHA-256 en hexadecimal. */
  hash: (texto: string) => Promise<string>
  /** El reloj (en ms); se cambia en los tests. */
  ahora?: () => number
}

/**
 * La función del servidor se corta a los 150 s: el armado entero tiene que terminar antes.
 * Cada llamada a la IA usa solo el tiempo que queda, y no se empieza una con menos de MINIMO_LLAMADA_MS.
 */
export const PLAZO_MS = 140_000
export const MINIMO_LLAMADA_MS = 20_000
type Reloj = { queda: () => number }
function relojDe(deps: Dependencias): Reloj {
  const ahora = deps.ahora ?? Date.now
  const fin = ahora() + PLAZO_MS
  return { queda: () => fin - ahora() }
}

export type Carga = {
  imagenesBase64: string[]
  texto: string
  /** Apodo del perfil: se saca del texto siempre, esté donde esté. */
  apodo: string
  /** Nivel que eligió el adulto al cargar. Sin él, el del tema en el mapa ("como viene la tarea"). */
  nivel?: Nivel
}

export type UnidadArmada = {
  estado: 'lista'
  tema: string
  nivel: Nivel
  origen: 'preparado' | 'generado'
  vocabulario: string[]
  textoExtraido: string
  /** Solo si origen es "generado": la unidad controlada. "preparado" es el respaldo: el contenido escrito a mano. */
  unidad?: Unidad
  claveCache: string
}

export type ResultadoArmar =
  | UnidadArmada
  | { estado: 'tope' }
  /** No es una tarea de inglés o el tema no está en el mapa. */
  | { estado: 'tema-desconocido' }
  /** La IA no pudo armarla bien ni con el reintento. Si hay un tema preparado cercano, se sugiere. */
  | { estado: 'sin-unidad'; tema: string; temaPreparado?: string }
  | { estado: 'error'; motivo: MotivoError }
  /** No alcanzó el tiempo: mejor decirlo que cortarse a la mitad. */
  | { estado: 'tardo' }

/**
 * Versión del armado: si cambian los prompts o los controles, sube y la caché vieja no se usa.
 * v2: con cuento. v3: los temas escritos a mano también se arman desde la tarea.
 * v4: en tres pasos, con más teoría, el doble de ejemplos y de ejercicios y 4 opciones en "Completá".
 */
const VERSION = 'v4'

type Nivel = z.infer<typeof NIVEL>

const LECTURA = z.object({
  tema: z.string(),
  vocabulario: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  consignas: z.array(z.string()).max(10).default([]),
  oraciones: z.array(z.string()).max(20).default([]),
  textoExtraido: z.string().max(3000).default(''),
  /** De qué trata la tarea, en castellano ("la rutina diaria"): la unidad entera gira alrededor de eso. */
  situacion: z.string().max(120).default(''),
})

/** El modelo a veces envuelve el JSON en ```json ... ```; se toma desde la primera { hasta la última }. */
export function extraerJson(texto: string): unknown {
  const inicio = texto.indexOf('{')
  const fin = texto.lastIndexOf('}')
  if (inicio === -1 || fin < inicio) return null
  try {
    return JSON.parse(texto.slice(inicio, fin + 1))
  } catch {
    return null
  }
}

/**
 * Pide algo a la IA y lo controla; si no pasa, un reintento mostrándole los problemas.
 * Devuelve lo controlado, o null si tampoco pasó el reintento.
 */
async function pedirControlado<T>(
  ia: ProveedorIA,
  pedido: PedidoIA & { correccion?: unknown },
  controlar: (datos: unknown) => { ok: true; valor: T } | { ok: false; problemas: string[] },
  reloj: Reloj,
): Promise<T | null> {
  let actual = pedido
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    const queda = reloj.queda()
    // Sin tiempo para el reintento, queda sin resultado; sin tiempo para el primer intento, es que tardó.
    if (queda < MINIMO_LLAMADA_MS) {
      if (vuelta === 0) throw new ErrorIA('tiempo', 'No queda tiempo para este paso.')
      return null
    }
    const { texto } = await ia.generar(actual, { esperaMs: queda })
    const datos = extraerJson(texto)
    const r = datos === null ? { ok: false as const, problemas: ['La respuesta no es un objeto JSON válido.'] } : controlar(datos)
    if (r.ok) return r.valor
    actual = { ...pedido, correccion: { anterior: texto.slice(0, 20000), problemas: r.problemas.slice(0, 30) } } as PedidoIA
  }
  return null
}

type DatosDeLaTarea = { vocabulario: string[]; consignas: string[]; oraciones: string[]; situacion?: string }

/**
 * Pide la unidad de un tema del mapa con un nivel dado y la controla, en tres pasos para que ninguno tarde demasiado:
 * primero la teoría (sin ella no hay unidad); después, a la vez, los ejercicios (sin ellos tampoco) y el cuento
 * (si no sale, la unidad sigue sin él). Cada paso tiene su reintento. null si la unidad no pasó los controles.
 */
async function armarDelTema(
  ia: ProveedorIA,
  mapa: TemaMapa[],
  temaMapa: TemaMapa,
  nivel: Nivel,
  tarea: DatosDeLaTarea,
  reloj: Reloj,
): Promise<Unidad | null> {
  const pedido = {
    tema: {
      id: temaMapa.id,
      titulo: temaMapa.titulo,
      nombreEs: temaMapa.nombreEs,
      nivel,
      prerrequisitos: temaMapa.prerrequisitos,
      ideaClave: temaMapa.ideaClave,
      enfoque: temaMapa.enfoque,
      trampaDelEspanol: temaMapa.trampaDelEspanol,
      ejemplosModelo: temaMapa.ejemplos,
    },
    situacionDeLaTarea: tarea.situacion || undefined,
    vocabularioDeLaTarea: tarea.vocabulario,
    consignasDeLaTarea: tarea.consignas,
    oracionesDeLaTareaQueNoPodesCopiar: tarea.oraciones,
  }
  const ctx = {
    mapa,
    temaEsperado: temaMapa.id,
    oracionesDeLaTarea: tarea.oraciones,
    nivelEsperado: nivel,
    vocabularioDeLaTarea: tarea.vocabulario,
  }

  const contextoTeoria = JSON.stringify({ ...pedido, tiposDeError: PEDAGOGIA_BASE.tiposDeError.map((t) => t.nombre) })
  const teoria = await pedirControlado(ia, { tipo: 'armar-tema', contexto: contextoTeoria }, (datos) => controlarTeoria(datos, ctx), reloj)
  if (!teoria) return null

  // Los ejercicios y el cuento se arman sobre la teoría ya controlada.
  const { tema } = teoria
  const contexto = JSON.stringify({
    ...pedido,
    teoria: {
      regla: tema.regla,
      partes: tema.partes.map(({ id, titulo, explicacion }) => ({ id, titulo, explicacion })),
      vocabulario: tema.vocabulario,
    },
  })
  const [ejercicios, cuento] = await Promise.all([
    pedirControlado(ia, { tipo: 'armar-ejercicios', contexto }, (datos) => controlarEjercicios(datos, tema, ctx), reloj),
    pedirControlado(ia, { tipo: 'armar-cuento', contexto }, (datos) => {
      const c = controlarCuento((datos as { cuento?: unknown } | null)?.cuento, teoria, ctx.oracionesDeLaTarea)
      return 'cuento' in c ? { ok: true, valor: c.cuento } : { ok: false, problemas: [`El cuento no sirve: ${c.motivo}.`] }
    }, reloj).catch((error) => {
      // Si la IA falla con el cuento, la unidad sigue sin él.
      if (error instanceof ErrorIA) return null
      throw error
    }),
  ])
  if (!ejercicios) return null
  return { ...teoria, ejercicios, ...(cuento && { cuento }) }
}

export async function armarUnidad(carga: Carga, deps: Dependencias, mapa: TemaMapa[] = MAPA): Promise<ResultadoArmar> {
  const texto = anonimizar(carga.texto, [carga.apodo]).slice(0, 6000)
  const claveCache = await deps.hash([VERSION, texto, ...carga.imagenesBase64].join('\u0000'))
  // El nivel elegido cambia la unidad, pero no lo que se leyó: va en la clave del armado, no en claveCache.
  const claveArmado = await deps.hash(`armar-unidad|${carga.nivel ?? 'mapa'}|${claveCache}`)

  const guardada = await deps.cache.leer(claveArmado)
  if (guardada) return guardada as UnidadArmada

  if (!(await deps.sumarLlamada('tarea'))) return { estado: 'tope' }
  const reloj = relojDe(deps)

  try {
    // 4. Leer la tarea.
    const lectura = await pedirControlado(deps.ia, { tipo: 'leer-tarea', imagenesBase64: carga.imagenesBase64, texto }, (datos) => {
      const r = LECTURA.safeParse(datos)
      return r.success ? { ok: true, valor: r.data } : { ok: false, problemas: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }
    }, reloj)
    if (!lectura) return { estado: 'error', motivo: 'incompleta' }
    const temaMapa = mapa.find((t) => t.id === lectura.tema)
    if (!temaMapa) return { estado: 'tema-desconocido' }

    // Lo que viene de una foto también puede traer nombres: se limpian antes de guardar.
    const textoExtraido = anonimizar(lectura.textoExtraido || texto, [carga.apodo]).slice(0, 6000)
    const oraciones = lectura.oraciones.map((o) => anonimizar(o, [carga.apodo]))
    const base = {
      estado: 'lista' as const,
      tema: temaMapa.id,
      nivel: carga.nivel ?? temaMapa.nivel,
      vocabulario: [...new Set(lectura.vocabulario.map((v) => v.toLowerCase()))],
      textoExtraido,
      claveCache,
    }

    // 5. Armar la unidad desde la tarea, sea cual sea el tema.
    const unidad = await armarDelTema(deps.ia, mapa, temaMapa, base.nivel, {
      vocabulario: base.vocabulario,
      consignas: lectura.consignas,
      oraciones,
      situacion: lectura.situacion,
    }, reloj)
    // 6. Si no salió: en los temas escritos a mano, ese contenido (sin guardarlo en la caché, así se puede volver a probar).
    if (!unidad && temaMapa.preparado) return { ...base, nivel: temaMapa.nivel, origen: 'preparado' }
    if (!unidad) return { estado: 'sin-unidad', tema: temaMapa.id, temaPreparado: temaPreparadoCercano(temaMapa.id, mapa) }

    const resultado: UnidadArmada = { ...base, origen: 'generado', unidad }
    await deps.cache.guardar(claveArmado, 'armar-unidad', resultado)
    return resultado
  } catch (error) {
    if (error instanceof ErrorIA) return error.motivo === 'tiempo' ? { estado: 'tardo' } : { estado: 'error', motivo: error.motivo }
    throw error
  }
}

/** Una unidad ya guardada que el adulto quiere con otro nivel. Se rearma desde lo que se leyó de la tarea. */
export type Rearmado = {
  tema: string
  nivel: Nivel
  vocabulario: string[]
  textoExtraido: string
  /** La clave de la carga original: la fila guardada sigue siendo la misma. */
  claveCache: string
  apodo: string
}

/** Oraciones del texto leído (una por renglón o por punto, sin numeración): la unidad nueva tampoco las puede copiar. */
export function oracionesDelTexto(texto: string): string[] {
  return texto
    .split(/\n+|(?<=[.?!:])\s+/)
    .map((o) => o.replace(/^\s*(\d+|[a-z])[.)]\s+/i, '').trim())
    .filter((o) => o.split(/\s+/).length >= 3)
}

/**
 * Vuelve a armar la unidad de un tema con el nivel que eligió el adulto, sin volver a leer la tarea.
 * Igual que al armarla: caché, tope, controles (ahora con ese nivel) y un reintento.
 */
export async function rearmarConNivel(r: Rearmado, deps: Dependencias, mapa: TemaMapa[] = MAPA): Promise<ResultadoArmar> {
  const temaMapa = mapa.find((t) => t.id === r.tema)
  if (!temaMapa) return { estado: 'tema-desconocido' }
  const textoExtraido = anonimizar(r.textoExtraido, [r.apodo])
  const clave = await deps.hash(['rearmar', VERSION, r.tema, r.nivel, textoExtraido, ...r.vocabulario].join('\u0000'))

  const guardada = await deps.cache.leer(clave)
  if (guardada) return { ...(guardada as UnidadArmada), claveCache: r.claveCache }

  if (!(await deps.sumarLlamada('tarea'))) return { estado: 'tope' }
  const reloj = relojDe(deps)

  try {
    const unidad = await armarDelTema(deps.ia, mapa, temaMapa, r.nivel, {
      vocabulario: r.vocabulario,
      consignas: [],
      oraciones: oracionesDelTexto(textoExtraido),
    }, reloj)
    if (!unidad) return { estado: 'sin-unidad', tema: temaMapa.id, temaPreparado: temaPreparadoCercano(temaMapa.id, mapa) }
    const resultado: UnidadArmada = {
      estado: 'lista',
      tema: temaMapa.id,
      nivel: r.nivel,
      origen: 'generado',
      vocabulario: r.vocabulario,
      textoExtraido,
      unidad,
      claveCache: r.claveCache,
    }
    await deps.cache.guardar(clave, 'armar-unidad', resultado)
    return resultado
  } catch (error) {
    if (error instanceof ErrorIA) return error.motivo === 'tiempo' ? { estado: 'tardo' } : { estado: 'error', motivo: error.motivo }
    throw error
  }
}
