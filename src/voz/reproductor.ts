import type { Clip } from './catalogo'

// Reproduce tramos en orden. Primero el audio grabado; si no hay o no carga, la voz del navegador
// (speechSynthesis). Así los temas nuevos que arme la IA también se escuchan, aunque no tengan audio.

const TASA_COMPU = { normal: 0.95, lenta: 0.65 }
const TASA_AUDIO_LENTO = 0.7

export type Reproductor = {
  /** `acento`: la voz de la compu preferida para el inglés (en-US o en-GB), si hace falta. */
  /** `alTerminar`: se llama una vez, cuando termina la lista o cuando otra reproducción la corta. */
  reproducir: (clips: Clip[], acento: string, alTerminar?: () => void) => void
  parar: () => void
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
    const voz =
      clip.idioma === 'en'
        ? (voces.find((v) => v.lang === acento) ?? voces.find((v) => v.lang.toLowerCase().startsWith('en')))
        : (voces.find((v) => v.lang === 'es-AR') ?? voces.find((v) => v.lang.toLowerCase().startsWith('es')))
    const frase = new SpeechSynthesisUtterance(clip.texto)
    frase.lang = voz?.lang ?? (clip.idioma === 'en' ? acento : 'es-AR')
    if (voz) frase.voice = voz
    frase.rate = clip.lento ? TASA_COMPU.lenta : TASA_COMPU.normal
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
      if (miTurno === turno) hablarConLaCompu(clip, seguir)
    }
    if (!clip.archivo) return hablarConLaCompu(clip, seguir)

    audio ??= new Audio()
    audio.onended = seguir
    audio.onerror = respaldo
    audio.src = `${import.meta.env.BASE_URL}${clip.archivo}`
    const tasa = clip.lento ? TASA_AUDIO_LENTO : 1
    audio.defaultPlaybackRate = tasa
    audio.playbackRate = tasa
    audio.preservesPitch = true // más despacio, pero sin que la voz se ponga grave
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
