import { z } from 'zod'
import { NIVEL } from '../contenido/esquemas.ts'
import { MAPA, PEDAGOGIA_BASE, type TemaMapa } from '../curriculo/index.ts'
import { ErrorIA, type MotivoError, type PedidoIA, type ProveedorIA } from '../ia/proveedor.ts'
import { anonimizar } from './anonimizar.ts'
import { controlarUnidad } from './controles.ts'
import type { Unidad } from '../contenido/esquemas.ts'

// Arma la unidad de estudio a partir de lo que cargó la alumna. Sin Deno ni Supabase: recibe todo
// lo de afuera (IA, caché, tope) como dependencias, así se prueba entero con la IA falsa.
//
//   1. Saca nombres propios del texto (código).
//   2. Si esta misma carga ya se armó, la devuelve de la caché: no llama a la IA ni cuenta para el tope.
//   3. Cuenta la carga para el tope diario; si se pasó, responde con amabilidad.
//   4. La IA lee la tarea: tema del mapa, vocabulario y oraciones (que la unidad no puede copiar).
//   5. Si el tema está preparado (los 6 escritos a mano), se usa ese contenido: no hace falta armar.
//   6. Si no, la IA arma la unidad; el código la controla y, si falla, reintenta una vez con los problemas.

export type Dependencias = {
  ia: ProveedorIA
  cache: {
    leer: (clave: string) => Promise<unknown | null>
    guardar: (clave: string, tipo: 'armar-unidad' | 'ayuda-nueva', respuesta: unknown) => Promise<void>
  }
  /** Suma una carga del día; false si ya se llegó al tope. */
  sumarLlamada: () => Promise<boolean>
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
  nivel: z.infer<typeof NIVEL>
  origen: 'preparado' | 'generado'
  vocabulario: string[]
  textoExtraido: string
  /** Solo si origen es "generado": la unidad controlada. Los temas preparados ya están en la app. */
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

/** Versión del armado: si cambian los prompts o los controles, sube y la caché vieja no se usa. */
const VERSION = 'v1'

const LECTURA = z.object({
  tema: z.string(),
  vocabulario: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  consignas: z.array(z.string()).max(10).default([]),
  oraciones: z.array(z.string()).max(20).default([]),
  textoExtraido: z.string().max(3000).default(''),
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

/** El tema preparado más cercano: el mismo, o el prerrequisito preparado más próximo. */
function temaPreparadoCercano(tema: TemaMapa, mapa: TemaMapa[]): string | undefined {
  const visitados = new Set<string>()
  const cola = [tema.id]
  while (cola.length) {
    const id = cola.shift()!
    if (visitados.has(id)) continue
    visitados.add(id)
    const t = mapa.find((m) => m.id === id)
    if (!t) continue
    if (t.preparado) return t.id
    cola.push(...t.prerrequisitos)
  }
  return undefined
}

export async function armarUnidad(carga: Carga, deps: Dependencias, mapa: TemaMapa[] = MAPA): Promise<ResultadoArmar> {
  const texto = anonimizar(carga.texto, [carga.apodo]).slice(0, 6000)
  const claveCache = await deps.hash([VERSION, texto, ...carga.imagenesBase64].join('\u0000'))
  const claveArmado = await deps.hash(`armar-unidad|${claveCache}`)

  const guardada = await deps.cache.leer(claveArmado)
  if (guardada) return guardada as UnidadArmada

  if (!(await deps.sumarLlamada())) return { estado: 'tope' }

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

    // 5. Tema preparado: listo, sin armar nada.
    if (temaMapa.preparado) {
      const resultado: UnidadArmada = { ...base, origen: 'preparado' }
      await deps.cache.guardar(claveArmado, 'armar-unidad', resultado)
      return resultado
    }

    // 6. Armar la unidad.
    const contexto = JSON.stringify({
      tema: {
        id: temaMapa.id,
        titulo: temaMapa.titulo,
        nombreEs: temaMapa.nombreEs,
        nivel: temaMapa.nivel,
        prerrequisitos: temaMapa.prerrequisitos,
        ideaClave: temaMapa.ideaClave,
        enfoque: temaMapa.enfoque,
        trampaDelEspanol: temaMapa.trampaDelEspanol,
        ejemplosModelo: temaMapa.ejemplos,
      },
      tiposDeError: PEDAGOGIA_BASE.tiposDeError.map((t) => t.nombre),
      vocabularioDeLaTarea: base.vocabulario,
      consignasDeLaTarea: lectura.consignas,
      oracionesDeLaTareaQueNoPodesCopiar: oraciones,
    })
    const unidad = await pedirControlado(deps.ia, { tipo: 'armar-unidad', contexto }, (datos) => {
      const r = controlarUnidad(datos, { mapa, temaEsperado: temaMapa.id, oracionesDeLaTarea: oraciones })
      return r.ok ? { ok: true, valor: r.unidad } : r
    })
    if (!unidad) return { estado: 'sin-unidad', tema: temaMapa.id, temaPreparado: temaPreparadoCercano(temaMapa, mapa) }

    const resultado: UnidadArmada = { ...base, origen: 'generado', unidad }
    await deps.cache.guardar(claveArmado, 'armar-unidad', resultado)
    return resultado
  } catch (error) {
    if (error instanceof ErrorIA) return { estado: 'error', motivo: error.motivo }
    throw error
  }
}
