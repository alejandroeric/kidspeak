// Si la última vez la IA no contestó por falta de saldo, queda anotado en esta compu para avisarlo en el Modo adulto.

const CLAVE = 'ea-sin-saldo'

/** Cuándo pasó (ISO 8601), o null si no hay nada que avisar. */
export function leerSinSaldo(): string | null {
  try {
    const fecha = localStorage.getItem(CLAVE)
    return fecha && !Number.isNaN(Date.parse(fecha)) ? fecha : null
  } catch {
    return null
  }
}

/** Se anota con cada respuesta: aparece cuando falta saldo y se borra sola cuando la IA vuelve a contestar. */
export function anotarSaldo(r: { estado: string; motivo?: string }, ahora = new Date()): void {
  try {
    if (r.estado === 'error' && r.motivo === 'sin-saldo') localStorage.setItem(CLAVE, ahora.toISOString())
    else if (r.estado === 'lista' || r.estado === 'listo' || r.estado === 'sin-unidad' || r.estado === 'tema-desconocido')
      localStorage.removeItem(CLAVE)
  } catch {
    // Sin localStorage no hay aviso en el Modo adulto; el de la pantalla de carga sale igual.
  }
}
