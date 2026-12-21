import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EJERCICIOS, ESTRATEGIAS, TEMAS, type Ejercicio } from '@/contenido'
import { ESPERA_PARA_OFRECER_MS, TarjetaEjercicio } from '@/mision/TarjetaEjercicio'
import { ContextoKaty, SIN_SERVICIO, type ServicioKaty } from './contextoKaty'

type Completar = Extract<Ejercicio, { tipo: 'completar' }>
const ej = (id: string) => EJERCICIOS.find((e): e is Completar => e.id === id)!
const boton = (nombre: string | RegExp) => screen.getByRole('button', { name: nombre })
const ayudaEnPantalla = () => screen.getByRole('complementary', { name: 'Ayuda de Katy' })

function mostrar(e: Completar, servicio: Partial<ServicioKaty> = {}) {
  const katy = { ...SIN_SERVICIO, anotarQueSirvio: vi.fn(), pedirAyudaNueva: vi.fn(async () => null), ...servicio }
  const onTerminado = vi.fn()
  render(
    <ContextoKaty.Provider value={katy}>
      <TarjetaEjercicio ejercicio={e} conAyuda numero={1} total={3} decir={vi.fn()} reproducir={vi.fn()} idiomaKaty="es" onTerminado={onTerminado} />
    </ContextoKaty.Provider>,
  )
  return { katy, onTerminado }
}

const elegir = (opcion: string) => fireEvent.click(within(screen.getByRole('group', { name: 'Opciones' })).getByRole('button', { name: opcion }))

afterEach(() => vi.useRealTimers())

describe('Katy adaptativa', () => {
  it('"¿No entendí?" deja la pista y pregunta qué parte; cada botón lleva a su ayuda', () => {
    const { katy } = mostrar(ej('tb-c1'))
    fireEvent.click(boton('¿No entendí?'))
    expect(screen.getByText('Pista:').parentElement).toHaveTextContent(ej('tb-c1').pista)
    expect(screen.getByText('¿Qué parte no entendiste?')).toBeInTheDocument()

    fireEvent.click(boton('La regla'))
    expect(ayudaEnPantalla()).toHaveTextContent(TEMAS.find((t) => t.id === 'to-be')!.regla)
    expect(screen.queryByText('¿Qué parte no entendiste?')).toBeNull()

    // Caritas: la contenta anota que esa ayuda le sirvió.
    fireEvent.click(boton('Sí, me sirvió'))
    expect(katy.anotarQueSirvio).toHaveBeenCalledWith('to-be', 'general', 'regla-simple')
    expect(screen.queryByRole('group', { name: '¿Te sirvió?' })).toBeNull()
  })

  it('el tipo de error elige la primera ayuda, y la carita triste trae otra distinta', () => {
    mostrar(ej('tb-c1'))
    elegir('am') // otra opción de la lista: palabra parecida → empieza por la analogía
    elegir('are') // segundo error: Katy deja el ejemplo (si lo hay) y ofrece ayuda sola
    expect(screen.getByText('¿Qué parte no entendiste?')).toBeInTheDocument()
    fireEvent.click(boton('Explicámelo de otra forma'))
    const analogia = ESTRATEGIAS.find((s) => s.id === 'tb-analogia')!.texto
    expect(ayudaEnPantalla()).toHaveTextContent(analogia)

    fireEvent.click(boton('No me sirvió'))
    expect(ayudaEnPantalla()).not.toHaveTextContent(analogia)
  })

  it('empieza por la ayuda que le sirvió antes', () => {
    mostrar(ej('tb-c1'), { preferida: () => 'comparar-espanol' })
    fireEvent.click(boton('¿No entendí?'))
    fireEvent.click(boton('Explicámelo de otra forma'))
    expect(ayudaEnPantalla()).toHaveTextContent(ESTRATEGIAS.find((s) => s.id === 'tb-espanol')!.texto)
  })

  it('si acierta después de una ayuda, cuenta como que le sirvió', () => {
    const { katy, onTerminado } = mostrar(ej('tb-c1'))
    fireEvent.click(boton('¿No entendí?'))
    fireEvent.click(boton('Las palabras'))
    elegir('is')
    expect(katy.anotarQueSirvio).toHaveBeenCalledWith('to-be', 'general', 'significado')
    fireEvent.click(boton('Siguiente'))
    expect(onTerminado.mock.calls[0][0]).toMatchObject({ aciertoPrimerIntento: true, pistasUsadas: 2 })
  })

  it('agotadas las preparadas, pide una a la IA; si no hay, sugiere el tema previo', async () => {
    const pedirAyudaNueva = vi
      .fn()
      .mockResolvedValueOnce({ escalon: 'ia', texto: 'Pensalo como un tren: cada vagón va en su lugar.' })
      .mockResolvedValueOnce(null)
    mostrar(ej('ps-c1'), { pedirAyudaNueva })
    fireEvent.click(boton('¿No entendí?'))
    const pedir = () => fireEvent.click(boton(/otra forma|¿No entendí\?/))
    // Sube toda la escalera preparada (cada vez una distinta) hasta que no queda ninguna.
    const vistas = new Set<string>()
    for (let i = 0; i < 12 && pedirAyudaNueva.mock.calls.length === 0; i++) {
      if (!screen.queryByText('¿Qué parte no entendiste?')) fireEvent.click(boton('¿No entendí?'))
      await act(async () => fireEvent.click(boton('Explicámelo de otra forma')))
      const texto = screen.queryByRole('complementary', { name: 'Ayuda de Katy' })?.textContent
      if (texto && pedirAyudaNueva.mock.calls.length === 0) {
        expect(vistas.has(texto)).toBe(false)
        vistas.add(texto)
      }
    }
    expect(pedirAyudaNueva).toHaveBeenCalledTimes(1)
    expect(pedirAyudaNueva.mock.calls[0][1]).toContain(ej('ps-c1').pista) // le dice qué ayudas ya le dio
    expect(ayudaEnPantalla()).toHaveTextContent('Pensalo como un tren')

    pedir()
    await act(async () => fireEvent.click(boton('Explicámelo de otra forma')))
    expect(screen.getByText(/Esto se apoya en/)).toHaveTextContent('Verb To Be')
  })

  it('si se queda quieta, Katy le ofrece ayuda sola', () => {
    vi.useFakeTimers()
    mostrar(ej('tb-c1'))
    act(() => vi.advanceTimersByTime(ESPERA_PARA_OFRECER_MS - 1000))
    expect(screen.queryByText('¿Qué parte no entendiste?')).toBeNull()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByText('¿Qué parte no entendiste?')).toBeInTheDocument()
  })
})
