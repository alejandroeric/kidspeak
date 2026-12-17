import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { PantallaPronunciacion } from './PantallaPronunciacion'

describe('Practicá cómo suena', () => {
  it('muestra los sonidos de sus temas y los trabalenguas', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onSalir={vi.fn()} />)
    expect(screen.getByRole('button', { name: /th con voz/ })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Trabalenguas' })).getAllByRole('button')).toHaveLength(5)
  })

  it('sin temas trabajados, avisa que los sonidos aparecen después de una Misión', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={[]} onSalir={vi.fn()} />)
    expect(screen.getByText(/Cuando hagas una Misión/)).toBeInTheDocument()
  })

  it('recorre las palabras de un sonido con las caritas y al final festeja; sin micrófono lo dice en voz alta', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onSalir={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    expect(screen.getByRole('region', { name: 'Consejo de Katy' })).toHaveTextContent(/lengua/)
    expect(screen.getByText('No puedo usar el micrófono. Decilo en voz alta y después elegí cómo te salió.')).toBeInTheDocument()
    for (const palabra of ['this', 'that', 'mother', 'they']) {
      expect(screen.getByRole('button', { name: `Escuchar: ${palabra}` })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Me salió bien' }))
    }
    expect(screen.getByText('¡Lo dijiste todo en voz alta!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Practicar otra cosa' }))
    expect(screen.getByRole('heading', { name: 'Trabalenguas' })).toBeInTheDocument()
  })

  it('la velocidad elegida queda marcada', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={[]} onSalir={vi.fn()} />)
    fireEvent.click(screen.getAllByRole('button', { name: /She sees six shiny shells/ })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Conejo' }))
    expect(screen.getByRole('button', { name: 'Conejo' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'false')
  })
})
