import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BotonActualizar } from './BotonActualizar'
import { useVersionNueva } from './version'

function Prueba({ consultar }: { consultar: () => Promise<boolean> }) {
  return useVersionNueva(consultar, true) ? <BotonActualizar onActualizar={() => document.body.setAttribute('data-recargo', 'si')} /> : null
}

describe('aviso de versión nueva', () => {
  it('si se publicó otra versión aparece el botón, y Actualizar recarga', async () => {
    render(<Prueba consultar={async () => true} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Actualizar' }))
    expect(document.body.getAttribute('data-recargo')).toBe('si')
  })

  it('con la misma versión no aparece; se vuelve a fijar al volver a la pestaña', async () => {
    const consultar = vi.fn(async () => false)
    render(<Prueba consultar={consultar} />)
    await act(async () => {})
    expect(screen.queryByRole('button', { name: 'Actualizar' })).toBeNull()
    consultar.mockResolvedValue(true)
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    expect(await screen.findByRole('button', { name: 'Actualizar' })).toBeInTheDocument()
  })
})
