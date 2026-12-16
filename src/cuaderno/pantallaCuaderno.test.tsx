import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EJERCICIOS, type Ejercicio } from '@/contenido'
import { BANCO_PREPARADO } from '@/mision/mision'
import { PREFERENCIAS_INICIALES, type RelojRepaso } from '@/perfil/perfil'
import { anotar, elegirEjercicios } from './cuaderno'
import { PantallaCuaderno } from './PantallaCuaderno'

type Completar = Extract<Ejercicio, { tipo: 'completar' }>
const ej = (id: string) => EJERCICIOS.find((e): e is Completar => e.id === id)!
const boton = (nombre: string | RegExp) => screen.getByRole('button', { name: nombre })

/** Si `deEntrada` es false, primero se equivoca y después lo resuelve. */
function responder(e: Completar, deEntrada: boolean) {
  const opciones = within(screen.getByRole('group', { name: 'Opciones' }))
  if (!deEntrada) fireEvent.click(opciones.getByRole('button', { name: e.opciones.find((o) => !e.respuestas.includes(o))! }))
  fireEvent.click(opciones.getByRole('button', { name: e.respuestas.find((r) => e.opciones.includes(r))! }))
  fireEvent.click(boton('Siguiente'))
}

// Le costaron dos ejercicios de completar de temas distintos: tocan 4 ítems (estructura y palabra de cada uno).
const pendientes = [...anotar([], ej('tb-c1'), 'p1'), ...anotar([], ej('cn-c2'), 'p1')]
const ejercicios = elegirEjercicios(pendientes, [ej('tb-c1'), ej('cn-c2')])

function mostrar(relojRepaso: RelojRepaso = 0) {
  const onRepasado = vi.fn()
  const onSalir = vi.fn()
  render(
    <PantallaCuaderno
      preferencias={{ ...PREFERENCIAS_INICIALES, relojRepaso }}
      ejercicios={ejercicios}
      pendientes={pendientes}
      banco={BANCO_PREPARADO}
      onRepasado={onRepasado}
      onSalir={onSalir}
    />,
  )
  return { onRepasado, onSalir }
}

afterEach(() => vi.useRealTimers())

describe('PantallaCuaderno', () => {
  it('sin reloj: hace los ejercicios, sube de caja lo que salió bien y vuelve a la 1 lo que costó', () => {
    const { onRepasado, onSalir } = mostrar()
    expect(screen.queryByRole('progressbar')).toBeNull()
    responder(ej('tb-c1'), true)
    responder(ej('cn-c2'), false)

    const cambios = onRepasado.mock.calls.flatMap(([c]) => c)
    expect(cambios.map((i) => [i.tema, i.tipo, i.caja])).toEqual([
      ['to-be', 'estructura', 2],
      ['to-be', 'palabra', 2],
      ['can', 'estructura', 1],
      ['can', 'palabra', 1],
    ])
    expect(screen.getByRole('heading', { name: '¡Listo por hoy!' })).toBeInTheDocument()
    expect(screen.getByText(/Repasaste 2 ejercicios/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Volver al inicio' })[1])
    expect(onSalir).toHaveBeenCalled()
  })

  it('con reloj: la barra avanza y, al terminar el tiempo, cierra después del ejercicio en curso', () => {
    vi.useFakeTimers()
    mostrar(3)
    const barra = screen.getByRole('progressbar', { name: 'Tiempo del entrenamiento' })
    expect(barra).toHaveAttribute('aria-valuemax', '180')
    act(() => vi.advanceTimersByTime(60_000))
    expect(barra).toHaveAttribute('aria-valuenow', '60')

    act(() => vi.advanceTimersByTime(120_000))
    expect(screen.getByText(/Se terminó el tiempo/)).toBeInTheDocument()
    // Todavía puede terminar el que está haciendo; después, listo (aunque quedaba otro).
    responder(ej('tb-c1'), true)
    expect(screen.getByRole('heading', { name: '¡Listo por hoy!' })).toBeInTheDocument()
    expect(screen.getByText(/Repasaste 1 ejercicio\./)).toBeInTheDocument()
  })
})
