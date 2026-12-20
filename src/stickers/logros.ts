import { fechaLocal } from '@/cuaderno/cuaderno'
import { DIAS_POR_STICKER, STICKERS_DE, type Logro } from './catalogo'

// Qué sticker gana cada logro. Solo reglas, sin pantallas ni base: lo que devuelven se guarda tal cual.

/** Un sticker ganado por un perfil (tabla kidspeak.stickers). actualizadoEn: cuándo lo ganó. */
export type StickerGanado = { id: string; perfilId: string; sticker: string; actualizadoEn: string }

/** Un día en que practicó (tabla kidspeak.dias_practicados). */
export type DiaPracticado = { id: string; perfilId: string; dia: string; actualizadoEn: string }

export const idDeSticker = (perfilId: string, sticker: string) => `${perfilId}|${sticker}`
export const idDeDia = (perfilId: string, dia: string) => `${perfilId}|${dia}`

/** Anota hoy como día practicado; null si ya estaba anotado. */
export function anotarDia(dias: readonly DiaPracticado[], perfilId: string, ahora = new Date()): DiaPracticado | null {
  const dia = fechaLocal(ahora)
  const id = idDeDia(perfilId, dia)
  return dias.some((d) => d.id === id) ? null : { id, perfilId, dia, actualizadoEn: ahora.toISOString() }
}

/**
 * Los stickers nuevos que gana con este logro: el primero de su lista que todavía no tiene. En "dias",
 * todos los que ya le corresponden por la cantidad de días practicados (así no se pierde ninguno
 * aunque se haya anotado más de un día sin conexión).
 */
export function ganar(
  logro: Logro,
  ganados: readonly StickerGanado[],
  perfilId: string,
  { diasPracticados = 0, ahora = new Date() }: { diasPracticados?: number; ahora?: Date } = {},
): StickerGanado[] {
  const tiene = new Set(ganados.filter((g) => g.perfilId === perfilId).map((g) => g.sticker))
  const lista = STICKERS_DE[logro]
  const candidatos = logro === 'dias' ? lista.filter((_, i) => DIAS_POR_STICKER[i] <= diasPracticados) : lista
  const nuevos = candidatos.filter((s) => !tiene.has(s.id))
  return (logro === 'dias' ? nuevos : nuevos.slice(0, 1)).map((s) => ({
    id: idDeSticker(perfilId, s.id),
    perfilId,
    sticker: s.id,
    actualizadoEn: ahora.toISOString(),
  }))
}
