import Anthropic from '@anthropic-ai/sdk'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ProveedorAnthropic } from '../_shared/ia/proveedor.ts'
import type { Dependencias, TipoTope } from '../_shared/unidad/armar.ts'

// Lo que comparten las funciones del servidor (solo Deno): claves, usuario, caché y tope.
// La lógica está en _shared/unidad, que se prueba con la IA falsa.

/**
 * Topes de IA por usuario y por día (se cambian con los secretos AI_TOPE_TAREAS y AI_TOPE_AYUDAS).
 * Tarea: leerla o cambiarle el nivel, unos US$0,30 cada una (hasta ~US$1 con reintento). Ayuda: menos de un centavo.
 * Material: ejercicios y preguntas nuevos para repasar un tema, una vez por tema (AI_TOPE_MATERIAL).
 */
const TOPES: Record<TipoTope, number> = {
  tarea: Number(Deno.env.get('AI_TOPE_TAREAS') ?? 5),
  ayuda: Number(Deno.env.get('AI_TOPE_AYUDAS') ?? 30),
  material: Number(Deno.env.get('AI_TOPE_MATERIAL') ?? 2),
  trabalenguas: Number(Deno.env.get('AI_TOPE_TRABALENGUAS') ?? 3),
}

// Solo la app publicada y el servidor local de desarrollo pueden llamar a las funciones.
const ORIGENES = ['https://alejandroeric.github.io', 'http://localhost:5180', 'http://localhost:5173']

export function cabeceras(req: Request): Record<string, string> {
  const origen = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

export function responder(req: Request, cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cabeceras(req), 'Content-Type': 'application/json' } })
}

// Claves nuevas (publishable/secret) con respaldo en las viejas (anon/service_role).
function clave(nuevas: string, vieja: string): string {
  const json = Deno.env.get(nuevas)
  if (json) return JSON.parse(json)['default']
  return Deno.env.get(vieja) ?? ''
}

const URL = () => Deno.env.get('SUPABASE_URL') ?? ''

/** Cliente con la sesión de quien llama: respeta la RLS (solo ve lo suyo). */
function clienteDelUsuario(req: Request): SupabaseClient {
  return createClient(URL(), clave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), {
    db: { schema: 'kidspeak' },
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Cliente del servidor: escribe unidades, caché y uso. Nunca sale de acá. */
export function clienteServidor(): SupabaseClient {
  return createClient(URL(), clave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), {
    db: { schema: 'kidspeak' },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * Comprueba la sesión y que sea miembro de English Adventure. Devuelve el usuario y su cliente,
 * o null si no puede usar la IA.
 */
export async function usuarioMiembro(req: Request): Promise<{ id: string; cliente: SupabaseClient } | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const cliente = clienteDelUsuario(req)
  const { data, error } = await cliente.auth.getUser(token)
  if (error || !data.user) return null
  const { data: miembro } = await cliente.from('miembros').select('usuario_id').eq('usuario_id', data.user.id).maybeSingle()
  return miembro ? { id: data.user.id, cliente } : null
}

async function sha256(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function dependencias(usuarioId: string): Dependencias {
  const servidor = clienteServidor()
  return {
    ia: new ProveedorAnthropic({
      cliente: new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') }),
      modeloInteligente: Deno.env.get('AI_MODEL_SMART'),
      modeloRapido: Deno.env.get('AI_MODEL_FAST'),
    }),
    cache: {
      async leer(c) {
        const { data } = await servidor.from('ai_cache').select('respuesta').eq('clave', c).maybeSingle()
        return data?.respuesta ?? null
      },
      async guardar(c, tipo, respuesta) {
        await servidor.from('ai_cache').upsert({ clave: c, tipo, respuesta })
      },
    },
    async sumarLlamada(tipo) {
      const { data, error } = await servidor.rpc('sumar_llamada', { p_usuario: usuarioId, p_tope: TOPES[tipo], p_tipo: tipo })
      return !error && data === true
    },
    async devolverLlamada(tipo) {
      // El mismo día que usa sumar_llamada (Argentina), como AAAA-MM-DD.
      const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
      const fila = () => ({ usuario_id: usuarioId, dia, tipo })
      const { data } = await servidor.from('ai_usage').select('llamadas').match(fila()).maybeSingle()
      if (!data || data.llamadas < 1) return
      // Solo si nadie la cambió en el medio: ante la duda, la carga queda contada y el tope nunca se pasa.
      await servidor
        .from('ai_usage')
        .update({ llamadas: data.llamadas - 1 })
        .match({ ...fila(), llamadas: data.llamadas })
    },
    hash: sha256,
  }
}
