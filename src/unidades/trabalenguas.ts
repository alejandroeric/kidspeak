import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { TRABALENGUAS_LISTA, TRABALENGUAS_NUEVO } from '@/contenido'
import type { Mision } from '@/mision/mision'
import type { RespuestaExtra } from './extra'

// Los trabalenguas de cada tema: los escribe la IA en el servidor (función trabalenguas), una vez por tema.

const FILA = z.object({ tema: z.string(), intentos: z.number(), contenido: z.array(TRABALENGUAS_NUEVO) })
export type TrabalenguasDelTema = z.infer<typeof FILA>

/** Los que ya tiene el perfil. null si no hay conexión. */
export async function listarTrabalenguas(supabase: SupabaseClient<any, any, any>, perfilId: string): Promise<TrabalenguasDelTema[] | null> {
  const { data, error } = await supabase.from('trabalenguas').select('tema, intentos, contenido').eq('perfil_id', perfilId)
  if (error) return null
  return (data ?? []).flatMap((fila) => {
    const f = FILA.safeParse(fila)
    return f.success ? [f.data] : []
  })
}

/** Pide los de un tema. Nunca falla: si algo sale mal, quedan los de siempre. */
export async function pedirTrabalenguas(
  supabase: SupabaseClient<any, any, any>,
  perfilId: string,
  tema: Mision['tema'],
  timeout: number,
): Promise<RespuestaExtra> {
  const vocabulario = tema.vocabulario.filter((v) => v.length <= 40).slice(0, 40)
  const body = { perfilId, tema: tema.id, nivel: tema.nivel, vocabulario, yaExisten: TRABALENGUAS_LISTA.map((t) => t.texto) }
  try {
    const { data, error } = await supabase.functions.invoke('trabalenguas', { body, timeout })
    const r = z.object({ estado: z.string(), motivo: z.string().optional() }).safeParse(data)
    return !error && r.success ? r.data : { estado: 'error' }
  } catch {
    return { estado: 'error' }
  }
}
