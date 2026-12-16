import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BotonAudio } from '@/mision/BotonAudio'
import { useVichu } from './useVichu'
import { Vichu } from './Vichu'

// Vichu con dos parlantes, como en Escuchá y mirá (Escuchar y Modo Tortuga).
function DosParlantes({ fines }: { fines: (() => void)[] }) {
  const [hablando, avisar] = useVichu()
  return (
    <>
      <Vichu hablando={hablando} />
      <BotonAudio aria-label="Escuchar" onEscuchar={(fin) => fines.push(fin)} onSonando={avisar} />
      <BotonAudio aria-label="Tortuga" onEscuchar={(fin) => fines.push(fin)} onSonando={avisar} />
    </>
  )
}

describe('Vichu', () => {
  it('saluda mientras suena su oración y vuelve a quedarse quieta al terminar', () => {
    const fines: (() => void)[] = []
    render(<DosParlantes fines={fines} />)
    expect(screen.getByRole('img', { name: 'Vichu' })).toHaveAttribute('src', '/img/amigos/vichu.webp')
    fireEvent.click(screen.getByRole('button', { name: 'Escuchar' }))
    expect(screen.getByRole('img', { name: 'Vichu está hablando' })).toHaveAttribute('src', '/img/amigos/vichu-habla.webp')
    act(() => fines[0]())
    expect(screen.getByRole('img', { name: 'Vichu' })).toBeInTheDocument()
  })

  it('si se pasa de Escuchar a Tortuga, sigue hablando hasta que termina la Tortuga', () => {
    const fines: (() => void)[] = []
    render(<DosParlantes fines={fines} />)
    fireEvent.click(screen.getByRole('button', { name: 'Escuchar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tortuga' }))
    act(() => fines[0]()) // el reproductor corta el primero
    expect(screen.getByRole('img', { name: 'Vichu está hablando' })).toBeInTheDocument()
    act(() => fines[1]())
    expect(screen.getByRole('img', { name: 'Vichu' })).toBeInTheDocument()
  })
})
