import { useCallback, useEffect, useRef, useState } from 'react'
import { disponibilidad, escuchar, type Disponibilidad, type Escuchado } from './reconocedor'

// Reconoce lo que dice mientras se graba, si el reconocimiento en la compu está listo.
// Cada vez nueva invalida la anterior: un resultado viejo nunca pinta la palabra siguiente.
export function useEscucha(activa: boolean, maximoSegundos: number) {
  const [escuchado, setEscuchado] = useState<Escuchado>()
  const vez = useRef(0)
  const actual = useRef<{ parar: () => void } | null>(null)

  const empezar = useCallback(() => {
    if (!activa) return
    const estaVez = ++vez.current
    setEscuchado(undefined)
    actual.current = escuchar(maximoSegundos, (e) => {
      if (estaVez === vez.current) setEscuchado(e)
    })
  }, [activa, maximoSegundos])

  const parar = useCallback(() => actual.current?.parar(), [])

  useEffect(
    () => () => {
      vez.current += 1
      actual.current?.parar()
    },
    [],
  )

  return { escuchado, empezar, parar }
}

/** Si la compu puede reconocer la voz (y colorear las palabras). Hasta saberlo, "no". Solo pregunta si hace falta. */
export function useDisponibilidad(haceFalta = true) {
  const [disp, setDisp] = useState<Disponibilidad>('no')
  useEffect(() => {
    if (!haceFalta) return
    let vigente = true
    void disponibilidad().then((d) => vigente && setDisp(d))
    return () => {
      vigente = false
    }
  }, [haceFalta])
  return [disp, setDisp] as const
}
