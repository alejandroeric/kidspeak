import { describe, expect, it } from 'vitest'
import { EJERCICIOS } from '@/contenido'
import { anotar, elegirEjercicios, fechaLocal, repasar, repasarCon, sumarDias, tocanHoy, type ItemCuaderno } from './cuaderno'

const ej = (id: string) => EJERCICIOS.find((e) => e.id === id)!
// Mediodía, para que el día sea el mismo en cualquier huso horario.
const dia = (fecha: string) => new Date(`${fecha}T12:00:00`)
const bien = { aciertoPrimerIntento: true, pistasUsadas: 0, resuelto: true }
const conPista = { aciertoPrimerIntento: true, pistasUsadas: 1, resuelto: true }

describe('fechas', () => {
  it('suma días cruzando meses y años, sin correrse por el horario de verano', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(sumarDias('2027-02-27', 2)).toBe('2027-03-01')
    expect(sumarDias('2026-03-28', 30)).toBe('2026-04-27')
  })
  it('hoy es el día de la compu, no el de UTC', () => {
    expect(fechaLocal(new Date(2026, 11, 16, 23, 30))).toBe('2026-12-16')
  })
})

describe('anotar', () => {
  it('anota la estructura y la palabra, para repasar mañana', () => {
    const items = anotar([], ej('cn-c2'), 'p1', dia('2026-12-16'))
    expect(items.map((i) => [i.tipo, i.tema, i.clave, i.caja, i.proximo])).toEqual([
      ['estructura', 'can', 'negativa', 1, '2026-12-17'],
      ['palabra', 'can', "can't", 1, '2026-12-17'],
    ])
    expect(items[0].ultimoEjercicio).toBe('cn-c2')
  })
  it('ordenar solo anota la estructura', () => {
    expect(anotar([], ej('cn-o2'), 'p1').map((i) => i.tipo)).toEqual(['estructura'])
  })
  it('si ya estaba (aunque estuviera aprendida), vuelve a la caja 1', () => {
    const [estructura] = anotar([], ej('cn-c2'), 'p1', dia('2026-12-01'))
    const aprendida = { ...estructura, caja: 5, aprendido: true }
    const [otra] = anotar([aprendida], ej('cn-o2'), 'p1', dia('2026-12-16'))
    expect(otra).toMatchObject({ id: estructura.id, caja: 1, aprendido: false, proximo: '2026-12-17', ultimoEjercicio: 'cn-o2' })
  })
})

describe('cajas Leitner', () => {
  const nuevo = (): ItemCuaderno => anotar([], ej('cn-o2'), 'p1', dia('2026-12-16'))[0]

  it('acertar sube de caja y espera 3, 7, 14 y 30 días; en la última, la aprendió', () => {
    let item = nuevo()
    const esperas: number[] = []
    let hoy = '2026-12-17'
    for (let caja = 1; caja <= 4; caja++) {
      item = repasar(item, true, 'cn-o2', dia(hoy))
      esperas.push((Date.parse(item.proximo) - Date.parse(hoy)) / 86_400_000)
      hoy = item.proximo
    }
    expect(esperas).toEqual([3, 7, 14, 30])
    expect(item.caja).toBe(5)
    item = repasar(item, true, 'cn-o2', dia(hoy))
    expect(item.aprendido).toBe(true)
  })

  it('fallar vuelve a la caja 1, para mañana', () => {
    const enCaja4 = { ...nuevo(), caja: 4 }
    expect(repasar(enCaja4, false, 'x', dia('2027-01-10'))).toMatchObject({ caja: 1, proximo: '2027-01-11' })
  })

  it('tocan hoy las que ya llegaron a su fecha y no están aprendidas', () => {
    const a = nuevo()
    expect(tocanHoy([a], '2026-12-16')).toEqual([])
    expect(tocanHoy([a], '2026-12-17')).toEqual([a])
    expect(tocanHoy([a], '2027-01-05')).toEqual([a])
    expect(tocanHoy([{ ...a, aprendido: true }], '2027-01-05')).toEqual([])
  })
})

describe('entrenamiento', () => {
  const banco = EJERCICIOS
  const items = anotar([], ej('cn-c2'), 'p1', dia('2026-12-16'))

  it('elige otro ejercicio de la misma estructura, no el mismo donde le costó', () => {
    const [estructura] = items
    const elegidos = elegirEjercicios([estructura], banco)
    expect(elegidos.map((e) => e.id)).toEqual(['cn-o2'])
  })

  it('un ejercicio que entrena la estructura y la palabra cubre las dos', () => {
    // Si solo está cn-c2 (estructura negativa y palabra can't), alcanza con uno.
    expect(elegirEjercicios(items, [ej('cn-c2')]).map((e) => e.id)).toEqual(['cn-c2'])
  })

  it('respeta el máximo y deja afuera lo que no tiene ejercicio en el banco', () => {
    const huerfano = { ...items[0], id: 'x', tema: 'tema-borrado' }
    expect(elegirEjercicios([huerfano, ...items], banco, 1)).toHaveLength(1)
    expect(elegirEjercicios([huerfano], banco)).toEqual([])
  })

  it('el resultado actualiza todos los ítems que ese ejercicio entrena', () => {
    const r = repasarCon(items, ej('cn-c2'), bien, dia('2026-12-17'))
    expect(r.map((i) => [i.clave, i.caja])).toEqual([
      ['negativa', 2],
      ["can't", 2],
    ])
    expect(repasarCon(items, ej('cn-c2'), conPista).map((i) => i.caja)).toEqual([1, 1])
    expect(repasarCon(items, ej('cn-c1'), bien)).toEqual([]) // afirmativa: no entrena nada de esto
  })
})
