import type { SupabaseClient } from '@supabase/supabase-js'
import type { EjercicioDeUnidad } from '@/contenido'
import type { Ayuda } from './escalera'

// Pide al servidor (función ayuda-nueva) una ayuda más cuando se terminaron las preparadas.
// El servidor llama a la IA dentro del tope del día y controla que no regale la respuesta.

type Respuesta = { estado: 'lista'; ayuda: { texto: string; ejemplo?: { en: string; es: string } } } | { estado: string }

/** Si la ayuda nueva tarda más que esto, Katy no la espera y pasa al tema previo. */
export const ESPERA_AYUDA_MS = 20_000

/** Lo que acepta el servidor: hasta 10 ayudas ya dadas, de hasta 400 letras cada una. */
export const ayudasParaElServidor = (dadas: string[]) => dadas.slice(-10).map((t) => t.slice(0, 400))

export function crearPedirAyudaNueva(supabase: SupabaseClient<any, any, any>) {
  return async (ejercicio: EjercicioDeUnidad, ayudasDadas: string[]): Promise<Ayuda | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('ayuda-nueva', {
        body: { ejercicio, ayudasDadas: ayudasParaElServidor(ayudasDadas) },
        timeout: ESPERA_AYUDA_MS,
      })
      const r = data as Respuesta | null
      if (error || r?.estado !== 'lista' || !('ayuda' in r) || typeof r.ayuda?.texto !== 'string') return null
      return { escalon: 'ia', texto: r.ayuda.texto, ejemplo: r.ayuda.ejemplo && { en: r.ayuda.ejemplo.en, es: r.ayuda.ejemplo.es } }
    } catch {
      return null // sin internet o tardó demasiado: Katy pasa al tema previo
    }
  }
}
