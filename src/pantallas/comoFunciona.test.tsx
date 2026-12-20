import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PREFERENCIAS_INICIALES, perfilVacio } from '@/perfil/perfil'
import { existeFraseDeKaty } from '@/voz/catalogo'
import { ComoFunciona } from './ComoFunciona'
import { Inicio } from './Inicio'
import { PARADAS } from './paradas'

describe('¿Cómo funciona?', () => {
  it('muestra el camino con sus paradas y las 6 estaciones de la Misión', () => {
    render(<ComoFunciona preferencias={PREFERENCIAS_INICIALES} onVolver={vi.fn()} />)
    const camino = screen.getByRole('list', { name: 'El camino de English Adventure' })
    expect(
      within(camino)
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent),
    ).toEqual([
      'Parada 1: Subís tu tarea',
      'Parada 2: Hacés la Misión',
      'Parada 3: Si no entendés, me llamás',
      'Parada 4: Repasás en tu cuaderno',
      'Parada 5: Practicás cómo suena',
    ])
    const mision = screen.getByRole('list', { name: 'Las paradas de la Misión' })
    expect(
      within(mision)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Explorá', 'Escuchá y mirá', 'Practicá con ayuda', 'Probá sola', 'Cuento', 'Volvé a tu tarea'])
  })

  it('cada parada tiene la voz grabada de Katy y la explicación para el adulto está guardada en un desplegable', () => {
    for (const p of PARADAS) expect(existeFraseDeKaty(p.id), p.id).toBe(true)
    render(<ComoFunciona preferencias={PREFERENCIAS_INICIALES} onVolver={vi.fn()} />)
    expect(screen.getAllByRole('button', { name: /^Escuchar a Katy/ })).toHaveLength(PARADAS.length)
    expect(screen.getByText('Para el adulto').closest('details')).not.toHaveAttribute('open')
    expect(screen.getByRole('heading', { name: 'Lo que viene' })).toBeInTheDocument()
  })

  it('"Volver" vuelve al inicio', () => {
    const onVolver = vi.fn()
    render(<ComoFunciona preferencias={PREFERENCIAS_INICIALES} onVolver={onVolver} />)
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
    expect(onVolver).toHaveBeenCalled()
  })
})

describe('Inicio: el botón "i"', () => {
  it('abre "¿Cómo funciona?"', () => {
    const onComoFunciona = vi.fn()
    render(
      <Inicio
        perfil={{ ...perfilVacio(), apodo: 'Pupi', id: 'p1', actualizadoEn: '2026-12-16T00:00:00Z' }}
        estadoNube="guardado"
        onModoAdulto={vi.fn()}
        onComoFunciona={onComoFunciona}
        hayJuegos={false}
        onJugar={vi.fn()}
        stickersGanados={0}
        onAlbum={vi.fn()}
        temasHechos={[]}
        onElegirTema={vi.fn()}
        misTemas={[]}
        onElegirMiTema={vi.fn()}
        onCargarTarea={vi.fn()}
        paraRepasarHoy={null}
        onRepasar={vi.fn()}
        onPronunciar={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '¿Cómo funciona?' }))
    expect(onComoFunciona).toHaveBeenCalled()
  })
})
