import { FunctionsFetchError, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { NIVEL, UNIDAD, type Unidad } from '@/contenido'
import type { ResultadoArmar } from '../../supabase/functions/_shared/unidad/armar.ts'

// Lo que la app le pide al servidor sobre las unidades: armarla desde la tarea, listarlas, borrarlas y cambiarles el nivel.
// La IA nunca corre en el navegador: todo pasa por las Edge Functions armar-unidad y cambiar-nivel.

export type Carga = { perfilId: string; imagenesBase64: string[]; texto: string }

/** Lo que devuelve armar-unidad, más lo que puede pasar del lado de la app. */
export type RespuestaArmar =
  (Extract<ResultadoArmar, { estado: 'lista' }> & { unidadId: string }) | Exclude<ResultadoArmar, { estado: 'lista' }> | { estado: 'sin-conexion' }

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
  armar: (carga: Carga) => Promise<RespuestaArmar>
  /** null si no hay conexión. */
  listar: (perfilId: string) => Promise<UnidadGuardada[] | null>
  borrar: (id: string) => Promise<boolean>
  /** Vuelve a armar los ejercicios de una unidad con otro nivel y la reemplaza. */
  cambiarNivel: (id: string, nivel: Nivel) => Promise<RespuestaArmar>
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

export function crearServicioUnidades(supabase: SupabaseClient<any, any, any>): ServicioUnidades {
  async function pedir(funcion: 'armar-unidad' | 'cambiar-nivel', body: object): Promise<RespuestaArmar> {
    const { data, error } = await supabase.functions.invoke(funcion, { body })
    if (error) return error instanceof FunctionsFetchError ? { estado: 'sin-conexion' } : { estado: 'error', motivo: 'otro' }
    return data as RespuestaArmar
  }

  return {
    armar: (carga) => pedir('armar-unidad', carga),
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
  }
}
