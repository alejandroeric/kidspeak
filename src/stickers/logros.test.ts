import { describe, expect, it } from 'vitest'
import { ALBUM, DIAS_POR_STICKER, LOGROS, STICKERS_DE } from './catalogo'
import { anotarDia, ganar, type StickerGanado } from './logros'

const P = 'perfil-1'
const ahora = new Date('2026-12-20T15:00:00-03:00')

describe('catálogo de stickers', () => {
  it('cada sticker aparece una sola vez en el álbum', () => {
    const ids = ALBUM.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('no usa los que hablan de rachas o niveles', () => {
    const fuera = ['7dias_practicando1', '7dias_practicando3', '7dias_practicando4', '30dias_practicando1', 'mision_lograda3', 'eng_tema_dominado5']
    for (const id of fuera) expect(ALBUM.some((s) => s.id === id)).toBe(false)
    for (const s of ALBUM) expect(`${s.es} ${s.en ?? ''}`).not.toMatch(/racha|seguidos|nivel|level/i)
  })

  it('un sticker de días por cada cantidad de días, y toda pista dice qué hacer', () => {
    expect(STICKERS_DE.dias).toHaveLength(DIAS_POR_STICKER.length)
    for (const s of ALBUM) expect(s.pista.length).toBeGreaterThan(5)
    expect(ALBUM.find((s) => s.id === '30dias_practicando3')?.pista).toBe('Practicá 30 días')
  })
})

describe('ganar stickers', () => {
  it('cada logro da el primero de su lista que no tiene', () => {
    const [primera] = ganar('mision', [], P, { ahora })
    expect(primera).toEqual({ id: `${P}|mision_lograda4`, perfilId: P, sticker: 'mision_lograda4', actualizadoEn: ahora.toISOString() })
    expect(ganar('mision', [primera], P, { ahora }).map((g) => g.sticker)).toEqual(['mision_lograda2'])
  })

  it('un logro de una sola vez no da nada la segunda vez', () => {
    const ganados = ganar('pregunto', [], P)
    expect(ganados.map((g) => g.sticker)).toEqual(['sticker_preguntar'])
    expect(ganar('pregunto', ganados, P)).toEqual([])
  })

  it('cuando se termina la lista no se gana nada más, y nunca se repite', () => {
    let ganados: StickerGanado[] = []
    for (let i = 0; i < 20; i++) ganados = [...ganados, ...ganar('trabalenguas', ganados, P)]
    expect(ganados.map((g) => g.sticker)).toEqual(STICKERS_DE.trabalenguas.map((s) => s.id))
  })

  it('los stickers de otro perfil no cuentan', () => {
    const deOtro = ganar('cuento', [], 'otro')
    expect(ganar('cuento', deOtro, P)).toHaveLength(1)
  })

  it('los días dan todos los que corresponden, contados en total', () => {
    expect(ganar('dias', [], P, { diasPracticados: 0 })).toEqual([])
    const hasta8 = ganar('dias', [], P, { diasPracticados: 8 })
    expect(hasta8.map((g) => g.sticker)).toEqual(['sticker_dia1', '7dias_practicando'])
    expect(ganar('dias', hasta8, P, { diasPracticados: 14 })).toEqual([])
    expect(ganar('dias', hasta8, P, { diasPracticados: 31 }).map((g) => g.sticker)).toEqual(['sticker_15dias', '30dias_practicando3'])
    expect(ganar('dias', [], P, { diasPracticados: 100 })).toHaveLength(6)
  })

  it('todos los logros tienen al menos un sticker', () => {
    for (const logro of LOGROS) expect(ganar(logro, [], P, { diasPracticados: 1 }).length).toBeGreaterThan(0)
  })
})

describe('días practicados', () => {
  it('anota hoy una sola vez, con la fecha de la compu', () => {
    const hoy = anotarDia([], P, ahora)
    expect(hoy).toMatchObject({ id: `${P}|2026-12-20`, perfilId: P, dia: '2026-12-20' })
    expect(anotarDia([hoy!], P, ahora)).toBeNull()
    expect(anotarDia([hoy!], P, new Date('2026-12-21T09:00:00-03:00'))?.dia).toBe('2026-12-21')
  })
})
