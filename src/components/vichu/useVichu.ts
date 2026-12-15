import { useCallback, useState } from 'react'

/**
 * Cuántos de sus parlantes están sonando: con dos botones (Escuchar y Tortuga) el fin de uno no
 * tiene que callarla si el otro empezó. Se conecta con `onSonando` de BotonAudio.
 */
export function useVichu(): [boolean, (sonando: boolean) => void] {
  const [sonando, setSonando] = useState(0)
  const avisar = useCallback((s: boolean) => setSonando((n) => Math.max(0, n + (s ? 1 : -1))), [])
  return [sonando > 0, avisar]
}
