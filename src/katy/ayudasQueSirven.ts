import type { Escalon, TipoError } from './escalera'

// Qué ayuda le sirvió a la alumna, por tema y tipo de error, para que Katy la use primero la próxima
// vez. Cuenta cuando toca la carita contenta o cuando acierta después de esa ayuda.

export type ErrorAnotado = TipoError | 'general'

export type AyudaQueSirve = {
  id: string
  perfilId: string
  tema: string
  tipoError: ErrorAnotado
  escalon: Escalon
  veces: number
  actualizadoEn: string
}

export const idDeAyuda = (perfilId: string, tema: string, tipoError: ErrorAnotado, escalon: Escalon) => `${perfilId}|${tema}|${tipoError}|${escalon}`

/** Suma una vez a esa ayuda. Devuelve el ítem cambiado, para guardarlo. */
export function anotarQueSirvio(
  items: readonly AyudaQueSirve[],
  perfilId: string,
  tema: string,
  tipoError: ErrorAnotado,
  escalon: Escalon,
  ahora = new Date(),
): AyudaQueSirve {
  const id = idDeAyuda(perfilId, tema, tipoError, escalon)
  const antes = items.find((i) => i.id === id)
  return { id, perfilId, tema, tipoError, escalon, veces: (antes?.veces ?? 0) + 1, actualizadoEn: ahora.toISOString() }
}

/** La que más le sirvió para ese tema y error; si no hay, la que más le sirvió con ese error en otro tema. */
export function ayudaPreferida(items: readonly AyudaQueSirve[], tema: string, tipoError: ErrorAnotado): Escalon | undefined {
  const mejor = (lista: AyudaQueSirve[]) => lista.sort((a, b) => b.veces - a.veces || b.actualizadoEn.localeCompare(a.actualizadoEn))[0]?.escalon
  const mismoError = items.filter((i) => i.tipoError === tipoError)
  return mejor(mismoError.filter((i) => i.tema === tema)) ?? (tipoError === 'general' ? undefined : mejor(mismoError))
}
