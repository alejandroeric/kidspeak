import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { INTENTOS_EXTRA, MATERIAL_EXTRA, type MaterialExtra } from '@/contenido'
import type { Mision } from '@/mision/mision'
import { ESPERA_MAXIMA_MS, type UnidadGuardada } from './servicio'

// Material nuevo para repasar un tema terminado: otros ejercicios y otras preguntas del cuento. Lo escribe la IA
// en el servidor (material-extra), una vez por tema. La app lo pide por detrás, lo guarda y lo va rotando.

export type ExtraGuardado = {
  id: string
  /** La tarea cargada de la que sale; null si es de un tema escrito a mano. */
  unidadId: string | null
  tema: string
  intentos: number
  material: MaterialExtra
}

const FILA = z.object({
  id: z.string(),
  unidad_id: z.string().nullable(),
  tema: z.string(),
  intentos: z.number(),
  contenido: MATERIAL_EXTRA,
})

/** Todo el material extra del perfil. null si no hay conexión. */
export async function listarExtras(supabase: SupabaseClient<any, any, any>, perfilId: string): Promise<ExtraGuardado[] | null> {
  const { data, error } = await supabase.from('material_extra').select('id, unidad_id, tema, intentos, contenido').eq('perfil_id', perfilId)
  if (error) return null
  return (data ?? []).flatMap((fila) => {
    const f = FILA.safeParse(fila)
    return f.success ? [{ id: f.data.id, unidadId: f.data.unidad_id, tema: f.data.tema, intentos: f.data.intentos, material: f.data.contenido }] : []
  })
}

/** El de una tarea cargada (con su unidad propia) o el de un tema escrito a mano. */
export const extraDe = (extras: readonly ExtraGuardado[], tema: string, unidad?: Pick<UnidadGuardada, 'id' | 'unidad'>) =>
  extras.find((x) => (unidad?.unidad ? x.unidadId === unidad.id : x.unidadId === null && x.tema === tema))

/** Si hay que pedírselo al servidor: nunca se pidió, o quedó una parte sin salir y le quedan intentos. */
export function faltaPedir(extra: ExtraGuardado | undefined, conCuento: boolean): boolean {
  if (!extra) return true
  const completo = extra.material.ejercicios.length > 0 && (!conCuento || extra.material.preguntas.length > 0)
  return !completo && extra.intentos < INTENTOS_EXTRA
}

export type RespuestaExtra = { estado: string; motivo?: string }

/**
 * Le pide al servidor el material de un tema. De una tarea cargada alcanza el id; un tema escrito a mano está
 * en la app y no en la base de datos, así que se manda. Nunca falla: si algo sale mal, el repaso sigue con lo de siempre.
 */
export async function pedirExtra(
  supabase: SupabaseClient<any, any, any>,
  perfilId: string,
  mision: Pick<Mision, 'tema' | 'propios' | 'cuento'>,
  unidad?: Pick<UnidadGuardada, 'id' | 'unidad'>,
): Promise<RespuestaExtra> {
  const { tema, propios, cuento } = mision
  const body = unidad?.unidad
    ? { perfilId, unidadId: unidad.id }
    : { perfilId, base: { tema, ejercicios: propios.filter((e) => e.tema === tema.id), cuento } }
  try {
    const { data, error } = await supabase.functions.invoke('material-extra', { body, timeout: ESPERA_MAXIMA_MS })
    const r = z.object({ estado: z.string(), motivo: z.string().optional() }).safeParse(data)
    return !error && r.success ? r.data : { estado: 'error' }
  } catch {
    return { estado: 'error' }
  }
}
