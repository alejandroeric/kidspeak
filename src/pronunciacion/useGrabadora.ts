import { useCallback, useEffect, useRef, useState } from 'react'

// Graba con el micrófono para que la alumna se escuche. La grabación vive solo en la memoria del
// navegador: no se sube a ningún lado y se borra al grabar otra vez o al salir de la pantalla.

export type EstadoGrabadora = 'lista' | 'pidiendo' | 'grabando' | 'grabada' | 'sin-microfono'

export const hayGrabadora = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export function useGrabadora(maximoSegundos: number) {
  const [estado, setEstado] = useState<EstadoGrabadora>(() => (hayGrabadora() ? 'lista' : 'sin-microfono'))
  const [url, setUrl] = useState<string>()
  const grabador = useRef<MediaRecorder | null>(null)
  const corte = useRef<ReturnType<typeof setTimeout>>(undefined)

  const parar = useCallback(() => {
    clearTimeout(corte.current)
    if (grabador.current?.state === 'recording') grabador.current.stop()
  }, [])

  const grabar = useCallback(async () => {
    if (!hayGrabadora()) return setEstado('sin-microfono')
    setEstado('pidiendo')
    let microfono: MediaStream
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      // No dio permiso o no hay micrófono: se sigue con caritas, sin grabar.
      return setEstado('sin-microfono')
    }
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
    g.onstop = () => {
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
    setEstado('grabando')
    corte.current = setTimeout(parar, maximoSegundos * 1000)
  }, [maximoSegundos, parar])

  /** Para empezar con otra palabra: se olvida la grabación anterior. */
  const olvidar = useCallback(() => {
    clearTimeout(corte.current)
    const g = grabador.current
    if (g?.state === 'recording') {
      // Lo que se estaba grabando se tira: no tiene que aparecer como grabación nueva.
      g.onstop = () => g.stream.getTracks().forEach((t) => t.stop())
      g.stop()
    }
    setUrl(undefined)
    setEstado((e) => (e === 'sin-microfono' ? e : 'lista'))
  }, [])

  // Al salir de la pantalla: se corta y se borra.
  useEffect(
    () => () => {
      clearTimeout(corte.current)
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

  return { estado, url, grabar, parar, olvidar }
}
