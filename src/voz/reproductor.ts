import type { Clip } from './catalogo'

// Reproduce tramos en orden. Primero el audio grabado; si no hay o no carga, la voz del navegador
// (speechSynthesis). Así los temas nuevos que arme la IA también se escuchan, aunque no tengan audio.

export const TASA_COMPU = { normal: 0.95, lenta: 0.65, rapida: 1.25 }
export const TASA_AUDIO_LENTO = 0.7
export const TASA_AUDIO_RAPIDO = 1.3

export type Reproductor = {
  /** `acento`: la voz de la compu preferida para el inglés (en-US o en-GB), si hace falta. */
  /** `alTerminar`: se llama una vez, cuando termina la lista o cuando otra reproducción la corta. */
  reproducir: (clips: Clip[], acento: string, alTerminar?: () => void) => void
  parar: () => void
}

// Katy y Vichu son chicas: de las voces de la compu se prefiere una de mujer. Los nombres son
// los de Windows, macOS, Android, iOS y Chrome; "Google ..." sin "Male" también es de mujer.
const MUJER =
  /\b(sabina|helena|laura|elvira|dalia|paloma|elena|paulina|m[oó]nica|marisol|soledad|ximena|luc[ií]a|zira|aria|jenny|michelle|samantha|karen|moira|tessa|susan|hazel|libby|sonia|serena|fiona|victoria|female)\b|^google (?!.*male)/i
const VARON = /\b(ra[uú]l|pablo|jorge|juan|diego|[aá]lvaro|david|mark|daniel|alex|fred|guy|george|ryan|thomas|male)\b/i

/**
 * Palabras en castellano que las voces "multilingües" de la compu confunden con una sigla y deletrean
 * ("usás" parece "USA" + s). Se le dicen escritas de otra forma que suena igual; en pantalla no cambian.
 */
const DECIR_ASI: [RegExp, string][] = [[/(?<!\p{L})(u)s(á|ás)(?!\p{L})/giu, '$1z$2']]

/** El texto tal como se lo damos a la voz en castellano. */
export const paraLaVozEnCastellano = (texto: string) => DECIR_ASI.reduce((t, [patron, cambio]) => t.replace(patron, cambio), texto)

/** Voz de la compu para un idioma: primero de mujer; después, la variante preferida del idioma. */
export function elegirVoz(voces: readonly SpeechSynthesisVoice[], idioma: 'es' | 'en', acento: string): SpeechSynthesisVoice | undefined {
  const variantes = idioma === 'en' ? [acento.toLowerCase()] : ['es-ar', 'es-419', 'es-us', 'es-mx']
  const delIdioma = voces.filter((v) => v.lang.toLowerCase().startsWith(idioma))
  const genero = (v: SpeechSynthesisVoice) => (MUJER.test(v.name) ? 0 : VARON.test(v.name) ? 2 : 1)
  const variante = (v: SpeechSynthesisVoice) => {
    const i = variantes.indexOf(v.lang.toLowerCase().replace('_', '-'))
    return i === -1 ? variantes.length : i
  }
  return [...delIdioma].sort((a, b) => genero(a) - genero(b) || variante(a) - variante(b))[0]
}

function hayVozDeLaCompu(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function crearReproductor(): Reproductor {
  let acento = 'en-US'
  let audio: HTMLAudioElement | undefined
  let cola: Clip[] = []
  // Cada reproducción nueva corta la anterior; este número evita que una vieja siga sonando.
  let turno = 0
  let avisarFin: (() => void) | undefined

  function terminar() {
    const avisar = avisarFin
    avisarFin = undefined
    avisar?.()
  }

  function hablarConLaCompu(clip: Clip, alTerminar: () => void) {
    if (!hayVozDeLaCompu()) return alTerminar()
    const voces = speechSynthesis.getVoices()
    const voz = elegirVoz(voces, clip.idioma === 'en' ? 'en' : 'es', acento)
    const frase = new SpeechSynthesisUtterance(clip.idioma === 'en' ? clip.texto : paraLaVozEnCastellano(clip.texto))
    frase.lang = voz?.lang ?? (clip.idioma === 'en' ? acento : 'es-AR')
    if (voz) frase.voice = voz
    frase.rate = clip.lento ? TASA_COMPU.lenta : clip.rapido ? TASA_COMPU.rapida : TASA_COMPU.normal
    frase.onend = alTerminar
    frase.onerror = alTerminar
    speechSynthesis.speak(frase)
  }

  function siguiente(miTurno: number) {
    if (miTurno !== turno) return
    const clip = cola.shift()
    if (!clip) return terminar()
    const seguir = () => siguiente(miTurno)
    const respaldo = () => {
      if (miTurno !== turno) return
      if (clip.url) seguir()
      else hablarConLaCompu(clip, seguir)
    }
    if (!clip.archivo && !clip.url) return hablarConLaCompu(clip, seguir)

    audio ??= new Audio()
    audio.onended = seguir
    audio.onerror = respaldo
    audio.src = clip.url ?? `${import.meta.env.BASE_URL}${clip.archivo}`
    const tasa = clip.lento ? TASA_AUDIO_LENTO : clip.rapido ? TASA_AUDIO_RAPIDO : 1
    audio.defaultPlaybackRate = tasa
    audio.playbackRate = tasa
    audio.preservesPitch = true // más despacio o más rápido, pero sin que cambie el tono
    audio.play()?.catch((e: unknown) => {
      // Cortarla a propósito (otra reproducción) no es un error; si no pudo sonar, la voz de la compu.
      if (!(e instanceof DOMException && e.name === 'AbortError')) respaldo()
    })
  }

  function parar() {
    turno += 1
    cola = []
    audio?.pause()
    if (hayVozDeLaCompu()) speechSynthesis.cancel()
    terminar()
  }

  return {
    parar,
    reproducir(clips, acentoPreferido, alTerminar) {
      parar()
      avisarFin = alTerminar
      acento = acentoPreferido
      cola = [...clips]
      siguiente(turno)
    },
  }
}
