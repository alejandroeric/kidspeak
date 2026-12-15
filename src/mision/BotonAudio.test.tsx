import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BotonAudio } from './BotonAudio'

describe('BotonAudio', () => {
  it('muestra las ondas mientras suena y las apaga cuando termina', () => {
    let terminar = () => {}
    render(
      <BotonAudio aria-label="Escuchar" onEscuchar={(fin) => (terminar = fin)}>
        x
      </BotonAudio>,
    )
    const boton = screen.getByRole('button', { name: 'Escuchar' })
    expect(boton).toHaveAttribute('data-sonando', 'false')
    fireEvent.click(boton)
    expect(boton).toHaveAttribute('data-sonando', 'true')
    act(() => terminar())
    expect(boton).toHaveAttribute('data-sonando', 'false')
  })

  it('si se vuelve a tocar mientras suena, las ondas siguen hasta que termina el último', () => {
    const fines: (() => void)[] = []
    render(
      <BotonAudio aria-label="Escuchar" onEscuchar={(fin) => fines.push(fin)}>
        x
      </BotonAudio>,
    )
    const boton = screen.getByRole('button', { name: 'Escuchar' })
    fireEvent.click(boton)
    fireEvent.click(boton)
    act(() => fines[0]())
    expect(boton).toHaveAttribute('data-sonando', 'true')
    act(() => fines[1]())
    expect(boton).toHaveAttribute('data-sonando', 'false')
  })
})
