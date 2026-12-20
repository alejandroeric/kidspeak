// Reconoce lo que dijo la alumna SOLO dentro de la compu (Web Speech API con processLocally): su voz
// no se manda a ningún servidor. Si el navegador no puede hacerlo así, no se reconoce nada y la
// pantalla sigue con las caritas.

export type Disponibilidad = 'lista' | 'para-bajar' | 'bajando' | 'no'

export type Alternativa = { texto: string; confianza: number }

export type Escuchado = { tipo: 'ok'; alternativas: Alternativa[] } | { tipo: 'no-escuche' } | { tipo: 'error' }

const IDIOMA = 'en-US'
const OPCIONES = { langs: [IDIOMA], processLocally: true }

// Lo mínimo de la API que se usa: TypeScript todavía no trae available, install ni processLocally.
type Resultados = ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }>
type Instancia = {
  lang: string
  processLocally: boolean
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((e: { results: Resultados }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type Constructor = {
  new (): Instancia
  available?: (o: typeof OPCIONES) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
  install?: (o: typeof OPCIONES) => Promise<boolean>
}

function constructor(): Constructor | undefined {
  const w = window as unknown as { SpeechRecognition?: Constructor }
  // Sin prefijo: available e install solo existen en el constructor nuevo.
  return w.SpeechRecognition?.available ? w.SpeechRecognition : undefined
}

export async function disponibilidad(): Promise<Disponibilidad> {
  const SR = constructor()
  if (!SR?.available) return 'no'
  try {
    const d = await SR.available(OPCIONES)
    return d === 'available' ? 'lista' : d === 'downloadable' ? 'para-bajar' : d === 'downloading' ? 'bajando' : 'no'
  } catch {
    return 'no'
  }
}

/** Baja el paquete de inglés para reconocer en la compu. Tiene que llamarse desde un toque (el navegador lo exige). */
export async function bajarIngles(): Promise<boolean> {
  try {
    return (await constructor()?.install?.(OPCIONES)) ?? false
  } catch {
    return false
  }
}

/** Después de parar, lo que se espera el resultado antes de seguir sin él. */
const ESPERA_RESULTADO_MS = 4000

/** Escucha hasta `parar()` (o hasta `maximoSegundos`) y devuelve lo que entendió. */
export function escuchar(maximoSegundos: number, alTerminar: (e: Escuchado) => void): { parar: () => void } {
  const SR = constructor()
  if (!SR) {
    alTerminar({ tipo: 'error' })
    return { parar: () => {} }
  }
  const r = new SR()
  r.lang = IDIOMA
  r.processLocally = true
  r.interimResults = false
  // Sigue escuchando aunque haga pausas (un trabalenguas): para cuando para la grabación.
  r.continuous = true
  r.maxAlternatives = 5
  let resultado: Escuchado = { tipo: 'no-escuche' }
  r.onresult = (e) => {
    const finales = Array.from(e.results).filter((x) => x.isFinal)
    if (finales.length === 0) return
    // Con varias partes (pausas), se juntan las primeras alternativas; las demás solo de la primera parte.
    const unidas = finales.map((x) => x[0].transcript.trim()).join(' ')
    const otras = Array.from(finales[0])
      .slice(1)
      .map((a) => ({ texto: a.transcript.trim(), confianza: a.confidence }))
    resultado = { tipo: 'ok', alternativas: [{ texto: unidas, confianza: finales[0][0].confidence }, ...otras] }
  }
  r.onerror = (e) => {
    resultado = e.error === 'no-speech' || e.error === 'aborted' ? { tipo: 'no-escuche' } : { tipo: 'error' }
  }
  let terminado = false
  let limite: ReturnType<typeof setTimeout> | undefined
  function terminar(e: Escuchado) {
    if (terminado) return
    terminado = true
    clearTimeout(corte)
    clearTimeout(limite)
    alTerminar(e)
  }
  function parar() {
    if (terminado) return
    clearTimeout(corte)
    limite ??= setTimeout(() => terminar({ tipo: 'error' }), ESPERA_RESULTADO_MS)
    r.stop()
  }
  const corte = setTimeout(parar, maximoSegundos * 1000)
  r.onend = () => terminar(resultado)
  try {
    r.start()
  } catch {
    terminar({ tipo: 'error' })
  }
  return { parar }
}
