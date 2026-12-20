import { beforeEach, expect, it } from 'vitest'
import { anotarSaldo, leerSinSaldo } from './sinSaldo'

beforeEach(() => localStorage.clear())

it('avisa desde que falta saldo y se borra sola cuando la IA vuelve a contestar', () => {
  expect(leerSinSaldo()).toBeNull()
  anotarSaldo({ estado: 'error', motivo: 'sin-saldo' }, new Date('2026-12-20T15:00:00Z'))
  // Otros problemas no dicen nada del saldo.
  anotarSaldo({ estado: 'sin-conexion' })
  anotarSaldo({ estado: 'tope' })
  expect(leerSinSaldo()).toBe('2026-12-20T15:00:00.000Z')
  anotarSaldo({ estado: 'tema-desconocido' })
  expect(leerSinSaldo()).toBeNull()
})

it('un valor roto no avisa nada', () => {
  localStorage.setItem('ea-sin-saldo', 'cualquier cosa')
  expect(leerSinSaldo()).toBeNull()
})
