import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { RespuestaArmar, UnidadGuardada } from '@/unidades/servicio'
import { TemasCargados } from './TemasCargados'

const UNIDAD: UnidadGuardada = {
  id: 'u1',
  tema: 'can',
  nivel: 'preA1',
  origen: 'preparado',
  textoExtraido: 'Complete with can or can not.',
  creadoEn: '2026-12-10T12:00:00Z',
}

function mostrar(respuesta: RespuestaArmar) {
  const onCambiarNivel = vi.fn(async () => respuesta)
  render(<TemasCargados unidades={[UNIDAD]} onBorrar={async () => true} onCambiarNivel={onCambiarNivel} />)
  fireEvent.click(screen.getByRole('button', { name: /^Modificar Can/ }))
  return onCambiarNivel
}

describe('Temas cargados: modificar el nivel', () => {
  it('elige otro nivel y vuelve a armar los ejercicios', async () => {
    const onCambiarNivel = mostrar({
      estado: 'lista',
      tema: 'can',
      nivel: 'A1',
      origen: 'generado',
      vocabulario: [],
      textoExtraido: '',
      claveCache: 'c',
      unidadId: 'u1',
    })
    const armar = screen.getByRole('button', { name: 'Armar con este nivel' })
    // Con el nivel de ahora no hay nada que armar.
    expect(armar).toHaveProperty('disabled', true)
    // Al ser un tema preparado, avisa que pasa a estar armado por la IA.
    expect(screen.getByText(/quedan armados por la IA/)).toBeTruthy()

    fireEvent.click(within(screen.getByRole('group', { name: /Nivel de los ejercicios/ })).getByRole('radio', { name: /Básico/ }))
    fireEvent.click(armar)
    expect(onCambiarNivel).toHaveBeenCalledWith('u1', 'A1')
    expect(await screen.findByRole('status')).toHaveProperty('textContent', expect.stringContaining('Básico (Movers)'))
    expect(screen.queryByRole('button', { name: 'Armar con este nivel' })).toBeNull()
  })

  it('si llegó al tope del día, lo dice y el tema queda como estaba', async () => {
    mostrar({ estado: 'tope' })
    fireEvent.click(within(screen.getByRole('group', { name: /Nivel de los ejercicios/ })).getByRole('radio', { name: /Intermedio/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Armar con este nivel' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/quedó como estaba/)
    // Sigue abierto para probar más tarde o cancelar.
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: /^Modificar Can/ })).toBeTruthy()
  })
})
