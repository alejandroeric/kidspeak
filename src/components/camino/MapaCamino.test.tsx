import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MapaCamino } from './MapaCamino'
import type { Estacion } from './tipos'

const ESTACIONES: Estacion[] = [
  { id: 'a', titulo: 'Explorá', estado: 'hecha', pin: 'explora' },
  { id: 'b', titulo: 'Practicá con ayuda', estado: 'actual', pin: 'practica' },
  { id: 'c', titulo: 'Probá sola', estado: 'bloqueada', pin: 'proba' },
]

describe('MapaCamino', () => {
  it('nombra cada estación con su número, título y estado', () => {
    render(<MapaCamino titulo="Misión" estaciones={ESTACIONES} />)
    expect(screen.getByRole('button', { name: 'Estación 1: Explorá, hecha' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Estación 2: Practicá con ayuda, te toca ahora' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Estación 3: Probá sola, todavía bloqueada' })).toBeInTheDocument()
  })

  it('marca la estación actual como el paso en curso', () => {
    render(<MapaCamino titulo="Misión" estaciones={ESTACIONES} />)
    expect(screen.getByRole('button', { name: /te toca ahora/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('button', { name: /hecha/ })).not.toHaveAttribute('aria-current')
  })

  it('las bloqueadas se ven pero no se pueden elegir', () => {
    const onElegir = vi.fn()
    render(<MapaCamino titulo="Misión" estaciones={ESTACIONES} onElegir={onElegir} />)
    const bloqueada = screen.getByRole('button', { name: /bloqueada/ })
    expect(bloqueada).toBeDisabled()
    fireEvent.click(bloqueada)
    expect(onElegir).not.toHaveBeenCalled()
  })

  it('avisa qué estación se eligió', () => {
    const onElegir = vi.fn()
    render(<MapaCamino titulo="Misión" estaciones={ESTACIONES} onElegir={onElegir} />)
    fireEvent.click(screen.getByRole('button', { name: /hecha/ }))
    fireEvent.click(screen.getByRole('button', { name: /te toca ahora/ }))
    expect(onElegir.mock.calls).toEqual([['a'], ['b']])
  })

  it('el mapa tiene nombre para lectores de pantalla', () => {
    render(<MapaCamino titulo="Camino de la Misión Verb To Be" estaciones={ESTACIONES} />)
    expect(screen.getByRole('navigation', { name: 'Camino de la Misión Verb To Be' })).toBeInTheDocument()
  })

  it('cada estación muestra su pin ilustrado', () => {
    const { container } = render(<MapaCamino titulo="Misión" estaciones={ESTACIONES} />)
    const pines = [...container.querySelectorAll('img[src*="img/pines/"]')].map((img) => img.getAttribute('src'))
    expect(pines).toEqual(['/img/pines/explora.webp', '/img/pines/practica.webp', '/img/pines/proba.webp'])
  })
})
