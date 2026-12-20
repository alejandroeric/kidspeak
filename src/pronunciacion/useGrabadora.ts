import { useCallback, useEffect, useRef, useState } from 'react'

// Graba con el micrófono para que la alumna se escuche. La grabación vive solo en la memoria del
// navegador: no se sube a ningún lado y se borra al grabar otra vez o al salir de la pantalla.

export type EstadoGrabadora = 'lista' | 'pidiendo' | 'grabando' | 'grabada' | 'sin-microfono' | 'no-responde'

/** Si el micrófono no prende en este tiempo, se avisa y se puede probar otra vez. */
export const ESPERA_MICROFONO_MS = 8000
/** Volumen (0 a 1) desde el que se considera que habló. */
const SE_ESCUCHA = 0.04

export const hayGrabadora = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** Mide el volumen del micrófono mientras graba. Sin AudioContext no se mide nada (no es obligatorio). */
function medirVolumen(microfono: MediaStream, alMedir: (volumen: number) => void): () => void {
  try {
    const contexto = new AudioContext()
    const analizador = contexto.createAnalyser()
    contexto.createMediaStreamSource(microfono).connect(analizador)
    const muestras = new Float32Array(analizador.fftSize)
    const reloj = setInterval(() => {
      if (contexto.state !== 'running') return
      analizador.getFloatTimeDomainData(muestras)
      alMedir(
        Math.min(
          1,
          muestras.reduce((max, m) => Math.max(max, Math.abs(m)), 0),
        ),
      )
    }, 80)
    return () => {
      clearInterval(reloj)
      if (contexto.state !== 'closed') void contexto.close()
    }
  } catch {
    return () => {}
  }
}

export function useGrabadora(maximoSegundos: number) {
  const [estado, setEstado] = useState<EstadoGrabadora>(() => (hayGrabadora() ? 'lista' : 'sin-microfono'))
  const [url, setUrl] = useState<string>()
  /** Qué tan fuerte se escucha ahora (0 a 1), para mostrar que el micrófono la oye. */
  const [volumen, setVolumen] = useState(0)
  /** La última grabación salió casi en silencio. */
  const [muda, setMuda] = useState(false)
  // Cada pedido de micrófono invalida el anterior: si uno contesta tarde, se apaga y no graba.
  const vez = useRef(0)
  const grabador = useRef<MediaRecorder | null>(null)
  /** Deja de medir el volumen. */
  const soltar = useRef(() => {})
  const corte = useRef<ReturnType<typeof setTimeout>>(undefined)

  const parar = useCallback(() => {
    clearTimeout(corte.current)
    if (grabador.current?.state === 'recording') grabador.current.stop()
  }, [])

  const grabar = useCallback(async () => {
    if (!hayGrabadora()) return setEstado('sin-microfono')
    const estaVez = ++vez.current
    setEstado('pidiendo')
    clearTimeout(corte.current)
    corte.current = setTimeout(() => {
      vez.current += 1
      setEstado('no-responde')
    }, ESPERA_MICROFONO_MS)
    let microfono: MediaStream
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      // No dio permiso o no hay micrófono: se sigue con caritas, sin grabar.
      if (estaVez !== vez.current) return
      clearTimeout(corte.current)
      return setEstado('sin-microfono')
    }
    if (estaVez !== vez.current) return microfono.getTracks().forEach((t) => t.stop())
    clearTimeout(corte.current)
    const partes: Blob[] = []
    let g: MediaRecorder
    try {
      g = new MediaRecorder(microfono)
    } catch {
      // El navegador no sabe grabar este micrófono: se sigue con caritas.
      microfono.getTracks().forEach((t) => t.stop())
      return setEstado('sin-microfono')
    }
    grabador.current = g
    g.ondataavailable = (e) => partes.push(e.data)
    let maximo: number | undefined
    g.onstop = () => {
      soltar.current()
      setVolumen(0)
      setMuda(maximo !== undefined && maximo < SE_ESCUCHA)
      microfono.getTracks().forEach((t) => t.stop()) // apaga la lucecita del micrófono
      setUrl(URL.createObjectURL(new Blob(partes, { type: g.mimeType })))
      setEstado('grabada')
    }
    try {
      g.start()
    } catch {
      microfono.getTracks().forEach((t) => t.stop())
      return setEstado('sin-microfono')
    }
    soltar.current = medirVolumen(microfono, (v) => {
      maximo = Math.max(maximo ?? 0, v)
      setVolumen(v)
    })
    setEstado('grabando')
    corte.current = setTimeout(parar, maximoSegundos * 1000)
  }, [maximoSegundos, parar])

  // Al pasar a otra palabra o salir de la pantalla: se corta y se borra.
  useEffect(
    () => () => {
      vez.current += 1
      clearTimeout(corte.current)
      soltar.current()
      const g = grabador.current
      if (g?.state === 'recording') {
        g.onstop = null
        g.stop()
        g.stream.getTracks().forEach((t) => t.stop())
      }
    },
    [],
  )
  // La grabación anterior se borra de la memoria cuando hay otra (o ninguna).
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url])

  return { estado, url, volumen, muda, grabar, parar }
}
