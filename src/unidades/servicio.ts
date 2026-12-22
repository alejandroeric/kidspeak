import { FunctionsFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { NIVEL, UNIDAD, type Unidad } from '@/contenido'
import type { ResultadoArmar } from '../../supabase/functions/_shared/unidad/armar.ts'
import { listarExtras, pedirExtra, type ExtraGuardado, type RespuestaExtra } from './extra'
import { listarTrabalenguas, pedirTrabalenguas, type TrabalenguasDelTema } from './trabalenguas'
import type { Mision } from '@/mision/mision'

// Lo que la app le pide al servidor sobre las unidades: armarla desde la tarea, listarlas, borrarlas y cambiarles el nivel.
// La IA nunca corre en el navegador: todo pasa por las Edge Functions armar-unidad y cambiar-nivel.

/** nivel: el que eligió el adulto al cargar; sin él, el del tema ("como viene la tarea"). */
export type Carga = { perfilId: string; imagenesBase64: string[]; texto: string; nivel?: Nivel }

/** Lo que devuelve armar-unidad, más lo que puede pasar del lado de la app (sin internet, o tardó demasiado). */
export type RespuestaArmar =
  | (Extract<ResultadoArmar, { estado: 'lista' }> & { unidadId: string })
  | Exclude<ResultadoArmar, { estado: 'lista' | 'a-medias' }>
  | { estado: 'sin-conexion' }
  | { estado: 'tardo' }

/** Leer la tarea con la IA tarda bastante. Es lo que dura como mucho la función del servidor: pasado esto, ya no va a contestar. */
export const ESPERA_MAXIMA_MS = 150_000

/** Una unidad guardada (study_units). Si es "preparado", la Misión sale del contenido de la app. */
type Nivel = z.infer<typeof NIVEL>

export type UnidadGuardada = {
  id: string
  tema: string
  nivel: Nivel
  origen: 'preparado' | 'generado'
  textoExtraido: string
  unidad?: Unidad
  creadoEn: string
}

export type ServicioUnidades = {
  /** alTerminarLaTeoria: avisa cuando terminó la primera tanda (leer y la teoría) y empieza la segunda. */
  armar: (carga: Carga, alTerminarLaTeoria?: () => void) => Promise<RespuestaArmar>
  /** null si no hay conexión. */
  listar: (perfilId: string) => Promise<UnidadGuardada[] | null>
  borrar: (id: string) => Promise<boolean>
  /** Vuelve a armar los ejercicios de una unidad con otro nivel y la reemplaza. */
  cambiarNivel: (id: string, nivel: Nivel) => Promise<RespuestaArmar>
  /** El material nuevo para repasar que ya tiene el perfil. null si no hay conexión. */
  listarExtras: (perfilId: string) => Promise<ExtraGuardado[] | null>
  /** Pide el de un tema (tarda uno o dos minutos). unidad: si es de una tarea cargada. */
  pedirExtra: (perfilId: string, mision: Mision, unidad?: UnidadGuardada) => Promise<RespuestaExtra>
  /** Los trabalenguas de cada tema que ya tiene el perfil. null si no hay conexión. */
  listarTrabalenguas: (perfilId: string) => Promise<TrabalenguasDelTema[] | null>
  pedirTrabalenguas: (perfilId: string, tema: Mision['tema']) => Promise<RespuestaExtra>
}

const FILA = z.object({
  id: z.string(),
  tema: z.string(),
  nivel: NIVEL,
  origen: z.enum(['preparado', 'generado']),
  texto_extraido: z.string(),
  unidad: z.unknown(),
  creado_en: z.string(),
})

const LISTA = z.object({
  estado: z.literal('lista'),
  unidadId: z.string(),
  tema: z.string(),
  nivel: NIVEL,
  origen: z.enum(['preparado', 'generado']),
  unidad: UNIDAD.optional(),
})
const OTROS_ESTADOS = new Set(['tope', 'tema-desconocido', 'sin-unidad', 'error', 'tardo', 'a-medias'])

/** Revisa lo que contestó el servidor antes de usarlo: si vino vacío o con otra forma, es un error y no rompe la pantalla. */
export function comoRespuesta(data: unknown): RespuestaArmar | { estado: 'a-medias' } {
  const estado = (data as { estado?: unknown } | null)?.estado
  if (estado === 'lista') {
    const l = LISTA.safeParse(data)
    if (l.success && (l.data.origen === 'preparado' || l.data.unidad)) return data as RespuestaArmar
  } else if (typeof estado === 'string' && OTROS_ESTADOS.has(estado)) return data as RespuestaArmar
  return { estado: 'error', motivo: 'otro' }
}

/** Si invoke falló porque se cortó por tiempo (y no por falta de internet). */
const fueCortePorTiempo = (error: FunctionsFetchError) => (error.context as { name?: string } | undefined)?.name === 'AbortError'

/** Pasa una fila de la base a UnidadGuardada. Si una unidad generada no tiene la forma correcta, se descarta. */
export function deFila(fila: unknown): UnidadGuardada | null {
  const f = FILA.safeParse(fila)
  if (!f.success) return null
  const { id, tema, nivel, origen, texto_extraido, creado_en } = f.data
  const base = { id, tema, nivel, origen, textoExtraido: texto_extraido, creadoEn: creado_en }
  if (origen === 'preparado') return base
  const u = UNIDAD.safeParse(f.data.unidad)
  return u.success ? { ...base, unidad: u.data } : null
}

/** El servidor arma en dos tandas (cada una con su tiempo): si la primera quedó hecha, se pide lo mismo otra vez. */
export async function enDosTandas(
  pedirUnaVez: () => Promise<RespuestaArmar | { estado: 'a-medias' }>,
  alTerminarLaTeoria?: () => void,
): Promise<RespuestaArmar> {
  const primera = await pedirUnaVez()
  if (primera.estado !== 'a-medias') return primera
  alTerminarLaTeoria?.()
  const segunda = await pedirUnaVez()
  return segunda.estado === 'a-medias' ? { estado: 'error', motivo: 'otro' } : segunda
}

export function crearServicioUnidades(supabase: SupabaseClient<any, any, any>): ServicioUnidades {
  async function pedirUnaVez(funcion: 'armar-unidad' | 'cambiar-nivel', body: object): Promise<RespuestaArmar | { estado: 'a-medias' }> {
    try {
      const { data, error } = await supabase.functions.invoke(funcion, { body, timeout: ESPERA_MAXIMA_MS })
      if (error instanceof FunctionsFetchError) return fueCortePorTiempo(error) ? { estado: 'tardo' } : { estado: 'sin-conexion' }
      if (error) return { estado: 'error', motivo: 'otro' }
      return comoRespuesta(data)
    } catch {
      return { estado: 'error', motivo: 'otro' }
    }
  }

  const pedir = (funcion: 'armar-unidad' | 'cambiar-nivel', body: object, alTerminarLaTeoria?: () => void) =>
    enDosTandas(() => pedirUnaVez(funcion, body), alTerminarLaTeoria)

  return {
    armar: (carga, alTerminarLaTeoria) => pedir('armar-unidad', carga, alTerminarLaTeoria),
    async listar(perfilId) {
      const { data, error } = await supabase
        .from('study_units')
        .select('id, tema, nivel, origen, texto_extraido, unidad, creado_en')
        .eq('perfil_id', perfilId)
        .order('creado_en', { ascending: false })
      if (error) return null
      return (data ?? []).map(deFila).filter((u): u is UnidadGuardada => u !== null)
    },
    async borrar(id) {
      const { error } = await supabase.from('study_units').delete().eq('id', id)
      return !error
    },
    cambiarNivel: (unidadId, nivel) => pedir('cambiar-nivel', { unidadId, nivel }),
    listarExtras: (perfilId) => listarExtras(supabase, perfilId),
    pedirExtra: (perfilId, mision, unidad) => pedirExtra(supabase, perfilId, mision, unidad),
    listarTrabalenguas: (perfilId) => listarTrabalenguas(supabase, perfilId),
    pedirTrabalenguas: (perfilId, tema) => pedirTrabalenguas(supabase, perfilId, tema, ESPERA_MAXIMA_MS),
  }
}
