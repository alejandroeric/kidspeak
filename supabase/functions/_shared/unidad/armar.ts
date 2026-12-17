import { z } from 'zod'
import { NIVEL, type Unidad } from '../contenido/esquemas.ts'
import { MAPA, PEDAGOGIA_BASE, temaPreparadoCercano, type TemaMapa } from '../curriculo/index.ts'
import { ErrorIA, type MotivoError, type PedidoIA, type ProveedorIA } from '../ia/proveedor.ts'
import { anonimizar } from './anonimizar.ts'
import { controlarUnidad } from './controles.ts'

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
}

export type Carga = {
  imagenesBase64: string[]
  texto: string
  /** Apodo del perfil: se saca del texto siempre, esté donde esté. */
  apodo: string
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

/**
 * Versión del armado: si cambian los prompts o los controles, sube y la caché vieja no se usa.
 * v2: con cuento. v3: los temas escritos a mano también se arman desde la tarea.
 */
const VERSION = 'v3'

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
): Promise<T | null> {
  let actual = pedido
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    const { texto } = await ia.generar(actual)
    const datos = extraerJson(texto)
    const r = datos === null ? { ok: false as const, problemas: ['La respuesta no es un objeto JSON válido.'] } : controlar(datos)
    if (r.ok) return r.valor
    actual = { ...pedido, correccion: { anterior: texto.slice(0, 20000), problemas: r.problemas.slice(0, 30) } } as PedidoIA
  }
  return null
}

type DatosDeLaTarea = { vocabulario: string[]; consignas: string[]; oraciones: string[]; situacion?: string }

/** Pide la unidad de un tema del mapa con un nivel dado y la controla (paso 6). null si no pasó los controles. */
function armarDelTema(ia: ProveedorIA, mapa: TemaMapa[], temaMapa: TemaMapa, nivel: Nivel, tarea: DatosDeLaTarea) {
  const contexto = JSON.stringify({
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
    tiposDeError: PEDAGOGIA_BASE.tiposDeError.map((t) => t.nombre),
    situacionDeLaTarea: tarea.situacion || undefined,
    vocabularioDeLaTarea: tarea.vocabulario,
    consignasDeLaTarea: tarea.consignas,
    oracionesDeLaTareaQueNoPodesCopiar: tarea.oraciones,
  })
  return pedirControlado(ia, { tipo: 'armar-unidad', contexto }, (datos) => {
    const r = controlarUnidad(datos, {
      mapa,
      temaEsperado: temaMapa.id,
      oracionesDeLaTarea: tarea.oraciones,
      nivelEsperado: nivel,
      vocabularioDeLaTarea: tarea.vocabulario,
    })
    return r.ok ? { ok: true, valor: r.unidad } : r
  })
}

export async function armarUnidad(carga: Carga, deps: Dependencias, mapa: TemaMapa[] = MAPA): Promise<ResultadoArmar> {
  const texto = anonimizar(carga.texto, [carga.apodo]).slice(0, 6000)
  const claveCache = await deps.hash([VERSION, texto, ...carga.imagenesBase64].join('\u0000'))
  const claveArmado = await deps.hash(`armar-unidad|${claveCache}`)

  const guardada = await deps.cache.leer(claveArmado)
  if (guardada) return guardada as UnidadArmada

  if (!(await deps.sumarLlamada('tarea'))) return { estado: 'tope' }

  try {
    // 4. Leer la tarea.
    const lectura = await pedirControlado(deps.ia, { tipo: 'leer-tarea', imagenesBase64: carga.imagenesBase64, texto }, (datos) => {
      const r = LECTURA.safeParse(datos)
      return r.success ? { ok: true, valor: r.data } : { ok: false, problemas: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }
    })
    if (!lectura) return { estado: 'error', motivo: 'incompleta' }
    const temaMapa = mapa.find((t) => t.id === lectura.tema)
    if (!temaMapa) return { estado: 'tema-desconocido' }

    // Lo que viene de una foto también puede traer nombres: se limpian antes de guardar.
    const textoExtraido = anonimizar(lectura.textoExtraido || texto, [carga.apodo]).slice(0, 6000)
    const oraciones = lectura.oraciones.map((o) => anonimizar(o, [carga.apodo]))
    const base = {
      estado: 'lista' as const,
      tema: temaMapa.id,
      nivel: temaMapa.nivel,
      vocabulario: [...new Set(lectura.vocabulario.map((v) => v.toLowerCase()))],
      textoExtraido,
      claveCache,
    }

    // 5. Armar la unidad desde la tarea, sea cual sea el tema.
    const unidad = await armarDelTema(deps.ia, mapa, temaMapa, temaMapa.nivel, {
      vocabulario: base.vocabulario,
      consignas: lectura.consignas,
      oraciones,
      situacion: lectura.situacion,
    })
    // 6. Si no salió: en los temas escritos a mano, ese contenido (sin guardarlo en la caché, así se puede volver a probar).
    if (!unidad && temaMapa.preparado) return { ...base, origen: 'preparado' }
    if (!unidad) return { estado: 'sin-unidad', tema: temaMapa.id, temaPreparado: temaPreparadoCercano(temaMapa.id, mapa) }

    const resultado: UnidadArmada = { ...base, origen: 'generado', unidad }
    await deps.cache.guardar(claveArmado, 'armar-unidad', resultado)
    return resultado
  } catch (error) {
    if (error instanceof ErrorIA) return { estado: 'error', motivo: error.motivo }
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

  try {
    const unidad = await armarDelTema(deps.ia, mapa, temaMapa, r.nivel, {
      vocabulario: r.vocabulario,
      consignas: [],
      oraciones: oracionesDelTexto(textoExtraido),
    })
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
    if (error instanceof ErrorIA) return { estado: 'error', motivo: error.motivo }
    throw error
  }
}
