import { useEffect, useState } from 'react'

/** Cada cuánto se fija si se publicó una versión nueva (además de cada vez que se vuelve a la pestaña). */
export const CADA_MS = 5 * 60_000

/** true si la versión publicada no es la que está corriendo. Sin internet o sin el archivo, false. */
export async function hayVersionNueva(): Promise<boolean> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return false
    const { version } = (await r.json()) as { version?: unknown }
    return typeof version === 'string' && version !== __VERSION__
  } catch {
    return false
  }
}

/** Se fija cada CADA_MS y al volver a la pestaña. En desarrollo no hace nada (no hay version.json). */
export function useVersionNueva(consultar: () => Promise<boolean> = hayVersionNueva, activo = import.meta.env.PROD): boolean {
  const [nueva, setNueva] = useState(false)
  useEffect(() => {
    if (!activo || nueva) return
    let vivo = true
    const revisar = () => void consultar().then((n) => vivo && n && setNueva(true))
    const alVolver = () => document.visibilityState === 'visible' && revisar()
    revisar()
    const intervalo = setInterval(revisar, CADA_MS)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      vivo = false
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [consultar, activo, nueva])
  return nueva
}
