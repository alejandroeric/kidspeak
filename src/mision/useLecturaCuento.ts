import { useEffect, useMemo, useRef, useState } from 'react'
import { elegirVoz, TASA_AUDIO_LENTO, TASA_COMPU } from '@/voz/reproductor'
import { limitesDeOraciones, oracionDePalabra, palabraEnElTiempo, partesDelCuento, type AudioCuento } from './datosCuento'
import type { Velocidad } from './useVoz'

// Lee el cuento en voz alta y dice qué palabra suena, para el resaltado karaoke.
//  - Con audio grabado (los cuentos preparados): los tiempos de cada palabra vienen de la grabación.
//  - Sin audio, o si no carga: la voz de la compu, oración por oración. Resalta la palabra si el
//    navegador avisa cuál está diciendo (onboundary) y, si no, la oración entera.

type Lectura = { palabra: number; oracion: number }
const NADA: Lectura = { palabra: -1, oracion: -1 }

/** Velocidad y punto de partida del audio grabado. */
function prepararAudio(el: HTMLAudioElement, tasa: number, inicio: number, alFallar: () => void) {
  el.onerror = alFallar
  el.defaultPlaybackRate = tasa
  el.playbackRate = tasa
  el.preservesPitch = true // más despacio, pero sin que la voz se ponga grave
  el.currentTime = inicio
}

function escucharAvance(el: HTMLAudioElement, mirar: () => void) {
  el.ontimeupdate = mirar
  el.onended = mirar
}

const hayVozDeLaCompu = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function useLecturaCuento(oraciones: readonly string[], audio: AudioCuento | undefined, acento: string) {
  const partes = useMemo(() => partesDelCuento(oraciones), [oraciones])
  const limites = useMemo(() => limitesDeOraciones(partes), [partes])
  const [lectura, setLectura] = useState<Lectura>(NADA)
  const [sonando, setSonando] = useState(false)
  const elemento = useRef<HTMLAudioElement | null>(null)
  const cuadro = useRef(0)
  // Cada lectura nueva corta la anterior; este número evita que una vieja siga avisando.
  const turno = useRef(0)
  const sinGrabacion = useRef(!audio)

  function parar() {
    turno.current += 1
    cancelAnimationFrame(cuadro.current)
    elemento.current?.pause()
    if (hayVozDeLaCompu()) speechSynthesis.cancel()
    setSonando(false)
  }
  useEffect(() => () => parar(), [])

  function terminar(miTurno: number) {
    if (miTurno !== turno.current) return
    setSonando(false)
    setLectura(NADA)
  }

  /** La voz de la compu, desde la oración `desde` hasta `hasta` (o una sola palabra si `texto`). */
  function conLaCompu(miTurno: number, velocidad: Velocidad, desde: number, hasta: number, resaltar: boolean, texto?: string) {
    if (!hayVozDeLaCompu()) return terminar(miTurno)
    const voz = elegirVoz(speechSynthesis.getVoices(), 'en', acento)
    const decirOracion = (k: number) => {
      if (miTurno !== turno.current) return
      if (k > hasta) return terminar(miTurno)
      const frase = new SpeechSynthesisUtterance(texto ?? oraciones[k])
      frase.lang = voz?.lang ?? acento
      if (voz) frase.voice = voz
      frase.rate = velocidad === 'lenta' ? TASA_COMPU.lenta : TASA_COMPU.normal
      // Posición de cada palabra en la oración, para pasar de charIndex a la palabra del cuento.
      const inicios = partes[k].reduce<{ pos: number; i: number }[]>((lista, p, n) => {
        const pos = partes[k].slice(0, n).reduce((suma, x) => suma + x.texto.length, 0)
        return p.palabra ? [...lista, { pos, i: p.i }] : lista
      }, [])
      if (resaltar) {
        frase.onstart = () => miTurno === turno.current && setLectura({ palabra: -1, oracion: k })
        frase.onboundary = (e) => {
          if (miTurno !== turno.current || e.name !== 'word') return
          const palabra = [...inicios].reverse().find((x) => x.pos <= e.charIndex)?.i ?? -1
          setLectura({ palabra, oracion: k })
        }
      }
      frase.onend = () => decirOracion(k + 1)
      frase.onerror = () => terminar(miTurno)
      speechSynthesis.speak(frase)
    }
    decirOracion(desde)
  }

  /** El audio grabado desde el segundo `inicio` hasta `fin`; si no se puede, `respaldo`. */
  function conLaGrabacion(
    miTurno: number,
    a: AudioCuento,
    velocidad: Velocidad,
    inicio: number,
    fin: number,
    resaltar: boolean,
    respaldo: () => void,
  ) {
    const el = (elemento.current ??= new Audio(`${import.meta.env.BASE_URL}${a.archivo}`))
    const fallar = () => {
      if (miTurno !== turno.current) return
      sinGrabacion.current = true
      respaldo()
    }
    prepararAudio(el, velocidad === 'lenta' ? TASA_AUDIO_LENTO : 1, inicio, fallar)
    /** Mira por dónde va el audio. Devuelve false cuando ya terminó. */
    const mirar = () => {
      if (miTurno !== turno.current) return false
      const t = el.currentTime
      if (resaltar) {
        const palabra = palabraEnElTiempo(a.palabras, t)
        setLectura({ palabra, oracion: palabra < 0 ? -1 : oracionDePalabra(limites, palabra) })
      }
      if (t < fin && !el.ended) return true
      el.pause()
      terminar(miTurno)
      return false
    }
    // Cada cuadro, para que el resaltado vaya justo; y con timeupdate, que sigue aunque la pestaña no se vea.
    const seguir = () => {
      if (mirar()) cuadro.current = requestAnimationFrame(seguir)
    }
    escucharAvance(el, mirar)
    el.play()
      ?.then(() => {
        cuadro.current = requestAnimationFrame(seguir)
      })
      .catch((e: unknown) => {
        // Cortarla a propósito (otra lectura) no es un error.
        if (!(e instanceof DOMException && e.name === 'AbortError')) fallar()
      })
  }

  /** Lee de la oración `desde` a la `hasta`, resaltando o no. */
  function leer(velocidad: Velocidad, desde: number, hasta: number, resaltar: boolean, palabra?: { i: number; texto: string }) {
    parar()
    const miTurno = turno.current
    setSonando(true)
    const compu = () => conLaCompu(miTurno, velocidad, desde, hasta, resaltar, palabra?.texto)
    if (!audio || sinGrabacion.current) return compu()
    const [primera, ultima] = palabra ? [palabra.i, palabra.i] : [limites[desde][0], limites[hasta][1]]
    // Un poquito de aire al final, para no cortar la última sílaba.
    conLaGrabacion(miTurno, audio, velocidad, audio.palabras[primera][0], audio.palabras[ultima][1] + 0.15, resaltar, compu)
  }

  return {
    partes,
    lectura,
    sonando,
    parar,
    /** El cuento entero (o desde la oración donde se pausó), con resaltado. */
    escuchar: (velocidad: Velocidad) => leer(velocidad, Math.max(0, lectura.oracion), oraciones.length - 1, true),
    escucharOracion: (k: number, velocidad: Velocidad) => leer(velocidad, k, k, false),
    escucharPalabra: (i: number, texto: string, velocidad: Velocidad) => {
      const k = oracionDePalabra(limites, i)
      leer(velocidad, k, k, false, { i, texto })
    },
  }
}
