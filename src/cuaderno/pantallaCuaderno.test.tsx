import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EJERCICIOS, type Ejercicio } from '@/contenido'
import { BANCO_PREPARADO } from '@/mision/mision'
import { PREFERENCIAS_INICIALES, type RelojRepaso } from '@/perfil/perfil'
import { anotar, anotarPronunciacion, elegirEjercicios } from './cuaderno'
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
    // Dice qué tema repasa, y cambia con cada ejercicio.
    const tema = (id: string) => BANCO_PREPARADO.temas.find((t) => t.id === id)!
    const repasando = () => screen.getByText(/Estás repasando/).textContent
    expect(repasando()).toBe(`Estás repasando: ${tema('to-be').titulo} (${tema('to-be').nombreEs})`)
    responder(ej('tb-c1'), true)
    expect(repasando()).toBe(`Estás repasando: ${tema('can').titulo} (${tema('can').nombreEs})`)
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

  it('lo que le costó decir se repasa primero, en voz alta, y cambia de caja según cómo le sale', () => {
    const onRepasado = vi.fn()
    const paraDecir = [anotarPronunciacion('this', 'consejo-th-sonora', 'p1'), anotarPronunciacion('mother', 'consejo-th-sonora', 'p1')]
    render(
      <PantallaCuaderno
        preferencias={PREFERENCIAS_INICIALES}
        ejercicios={ejercicios.slice(0, 1)}
        paraDecir={paraDecir}
        pendientes={pendientes}
        banco={BANCO_PREPARADO}
        onRepasado={onRepasado}
        onSalir={vi.fn()}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Decí esta palabra' })).toBeInTheDocument()
    expect(screen.getByText('1 de 3')).toBeInTheDocument()
    fireEvent.click(boton('Me salió bien'))
    expect(boton('Escuchar: mother')).toBeInTheDocument()
    fireEvent.click(boton('No me salió'))
    expect(onRepasado.mock.calls.flatMap(([x]) => x).map((i) => [i.clave, i.caja])).toEqual([
      ['this', 2],
      ['mother', 1],
    ])
    responder(ej('tb-c1'), true)
    expect(screen.getByText(/Repasaste 3 cosas/)).toBeInTheDocument()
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
