import type { AuthError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { ResultadoAuth } from '@/pantallas/Ingresar'

// Traduce los errores de Supabase Auth a mensajes que dicen qué pasó y cómo seguir.
function mensajeDe(error: AuthError): string {
  if (error.status === 429 || error.code?.includes('rate_limit')) {
    return 'Pediste muchos códigos seguidos. Esperá unos minutos y probá de nuevo.'
  }
  if (error.code === 'otp_disabled' || error.code === 'signup_disabled' || /signups not allowed/i.test(error.message)) {
    return 'Ese mail no tiene cuenta. Usá el mismo mail con el que entrás a la app de la familia.'
  }
  if (error.code === 'otp_expired') return 'El código venció o no es correcto. Pedí uno nuevo.'
  if (!navigator.onLine) return 'No hay internet. Conectate y probá de nuevo.'
  return 'No se pudo completar. Probá de nuevo en un rato.'
}

export async function pedirCodigo(mail: string): Promise<ResultadoAuth> {
  // shouldCreateUser: false → nadie puede crearse una cuenta desde KidSpeak.
  const { error } = await supabase.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: false } })
  return error ? { ok: false, mensaje: mensajeDe(error) } : { ok: true }
}

export async function verificarCodigo(mail: string, codigo: string): Promise<ResultadoAuth> {
  const { error } = await supabase.auth.verifyOtp({ email: mail, token: codigo, type: 'email' })
  return error ? { ok: false, mensaje: mensajeDe(error) } : { ok: true }
}

export async function salir() {
  await supabase.auth.signOut()
}
