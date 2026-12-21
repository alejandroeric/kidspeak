import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { RespuestaArmar, UnidadGuardada } from '@/unidades/servicio'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba'
import { TemasCargados } from './TemasCargados'

const UNIDAD: UnidadGuardada = {
  id: 'u1',
  tema: 'can',
  nivel: 'preA1',
  origen: 'preparado',
  textoExtraido: 'Complete with can or can not.',
  creadoEn: '2026-12-10T12:00:00Z',
}

const LISTA: RespuestaArmar = {
  estado: 'lista',
  tema: 'can',
  nivel: 'preA1',
  origen: 'generado',
  vocabulario: [],
  textoExtraido: '',
  claveCache: 'c',
  unidadId: 'u1',
}

/** Una tarea armada por la IA; `sin`: lo que todavía no existía cuando se armó. */
function generada(sin?: 'pistaEjemplo' | 'dificultad'): UnidadGuardada {
  const unidad = unidadDePrueba()
  if (sin) for (const e of unidad.ejercicios) delete e[sin]
  return { ...UNIDAD, origen: 'generado', unidad }
}

function mostrar(respuesta: RespuestaArmar, unidad = UNIDAD) {
  const onCambiarNivel = vi.fn(async () => respuesta)
  render(<TemasCargados unidades={[unidad]} onBorrar={async () => true} onCambiarNivel={onCambiarNivel} />)
  fireEvent.click(screen.getByRole('button', { name: /^Modificar Can/ }))
  return onCambiarNivel
}

describe('Temas cargados: modificar el nivel', () => {
  it('elige otro nivel y vuelve a armar los ejercicios', async () => {
    const onCambiarNivel = mostrar({ ...LISTA, nivel: 'A1' })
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

  it.each(['pistaEjemplo', 'dificultad'] as const)('una tarea de antes (sin %s) se puede rehacer con el mismo nivel', async (sin) => {
    const onCambiarNivel = mostrar(LISTA, generada(sin))
    expect(screen.getByText(/es de antes de las últimas mejoras/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Rehacer los ejercicios' }))
    expect(onCambiarNivel).toHaveBeenCalledWith('u1', 'preA1')
    expect((await screen.findByRole('status')).textContent).toMatch(/más difíciles\. La Misión vuelve a empezar/)
  })

  it('si ya tiene todo, con el mismo nivel no hay nada que rehacer', () => {
    mostrar(LISTA, generada())
    expect(screen.queryByRole('button', { name: 'Rehacer los ejercicios' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Armar con este nivel' })).toHaveProperty('disabled', true)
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
