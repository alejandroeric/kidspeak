import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { armarMision, armarMisionDeUnidad, BANCO_PREPARADO } from '@/mision/mision'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba'
import { JUEGOS, oracionesParaAtrapar, parejasDeMemoria, PAREJAS_MEMORIA, puedeJugar, rondasParaEscuchar } from './datosJuegos'
import { ContextoLogros } from '@/stickers/contextoLogros'
import { PantallaJuegos } from './PantallaJuegos'

// Con este azar, mezclar deja todo en el orden en que venía: las cartas quedan "inglés, castellano" de a pares.
const sinMezclar = () => vi.spyOn(Math, 'random').mockReturnValue(0.999)
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('los juegos se arman con cualquier tema', () => {
  it('los 6 temas preparados y una tarea cargada tienen los tres juegos', () => {
    const misiones = [...BANCO_PREPARADO.temas.map((t) => armarMision(t.id as never)), armarMisionDeUnidad(unidadDePrueba())]
    for (const m of misiones) for (const j of JUEGOS) expect(puedeJugar(m, j.id), `${m.tema.id}: ${j.id}`).toBe(true)
  })

  it('Memoria: parejas del cuento sin palabras chiquitas ni traducciones repetidas', () => {
    const parejas = parejasDeMemoria(armarMision('can'))
    expect(parejas).toHaveLength(PAREJAS_MEMORIA)
    expect(parejas.map((p) => p.en)).not.toContain('the')
    expect(new Set(parejas.map((p) => p.es)).size).toBe(parejas.length)
  })

  it('Atrapá: solo oraciones de completar del tema, sin repetir', () => {
    const m = armarMision('can')
    const oraciones = oracionesParaAtrapar(m)
    expect(oraciones.length).toBeGreaterThanOrEqual(2)
    for (const o of oraciones) expect(o).toMatchObject({ tipo: 'completar', tema: 'can' })
    expect(new Set(oraciones.map((o) => o.oracion)).size).toBe(oraciones.length)
  })

  it('Escuchá y tocá: 4 opciones distintas y una es la que suena', () => {
    for (const r of rondasParaEscuchar(armarMision('plurales'))) {
      expect(new Set(r.opciones).size).toBe(4)
      expect(r.opciones).toContain(r.palabra)
    }
  })
})

const tema = () => ({ clave: 'can', titulo: 'Can / Can’t', mision: armarMision('can') })

const logros = { lograr: vi.fn(), practicar: vi.fn() }

function abrir(juego: string) {
  logros.lograr.mockClear()
  logros.practicar.mockClear()
  render(
    <ContextoLogros.Provider value={logros}>
      <PantallaJuegos temas={[tema()]} preferencias={PREFERENCIAS_INICIALES} onSalir={vi.fn()} />
    </ContextoLogros.Provider>,
  )
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${juego}`) }))
}

describe('jugar', () => {
  it('con un solo tema va directo a elegir el juego, y muestra los tres', () => {
    render(<PantallaJuegos temas={[tema()]} preferencias={PREFERENCIAS_INICIALES} onSalir={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Elegí un juego' })).toBeInTheDocument()
    for (const j of JUEGOS) expect(screen.getByRole('button', { name: new RegExp(`^${j.titulo}`) })).toBeInTheDocument()
  })

  it('con varios temas primero pregunta con cuál', () => {
    render(
      <PantallaJuegos temas={[tema(), { ...tema(), clave: 'otro', titulo: 'Plurals' }]} preferencias={PREFERENCIAS_INICIALES} onSalir={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Plurals/ }))
    expect(screen.getByRole('heading', { name: 'Elegí un juego' })).toBeInTheDocument()
  })

  it('Memoria: dos cartas que no son pareja se tapan; juntar todas termina el juego', () => {
    sinMezclar()
    vi.useFakeTimers()
    abrir('Memoria')
    const cartas = () => screen.getAllByRole('button', { name: /^Carta \d+, boca abajo$|pareja encontrada$/ })
    expect(cartas()).toHaveLength(PAREJAS_MEMORIA * 2)
    // La 1 (inglés de la primera pareja) con la 3 (inglés de la segunda): no son pareja.
    fireEvent.click(screen.getByRole('button', { name: 'Carta 1, boca abajo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Carta 3, boca abajo' }))
    expect(screen.getByRole('status')).toHaveTextContent('No son pareja')
    act(() => vi.advanceTimersByTime(1500))
    for (let i = 0; i < PAREJAS_MEMORIA; i++) {
      fireEvent.click(screen.getByRole('button', { name: `Carta ${2 * i + 1}, boca abajo` }))
      fireEvent.click(screen.getByRole('button', { name: `Carta ${2 * i + 2}, boca abajo` }))
    }
    expect(screen.getByRole('heading', { name: '¡Muy bien!' })).toBeInTheDocument()
    expect(screen.getByText(`Encontraste todas las parejas en ${PAREJAS_MEMORIA + 1} vueltas.`)).toBeInTheDocument()
    // Cuenta como día practicado y da el sticker del primer juego; con un error, no el de Memoria perfecta.
    expect(logros.practicar).toHaveBeenCalled()
    expect(logros.lograr.mock.calls).toEqual([['primer-juego']])
  })

  it('Memoria sin ningún error da el sticker de Súper memoria', () => {
    sinMezclar()
    abrir('Memoria')
    for (let i = 0; i < PAREJAS_MEMORIA; i++) {
      fireEvent.click(screen.getByRole('button', { name: `Carta ${2 * i + 1}, boca abajo` }))
      fireEvent.click(screen.getByRole('button', { name: `Carta ${2 * i + 2}, boca abajo` }))
    }
    expect(logros.lograr.mock.calls).toEqual([['primer-juego'], ['memoria-perfecta']])
  })

  it('Atrapá: la que no va da la pista; la que va completa la oración', () => {
    abrir('Atrapá la palabra')
    for (let n = 0; ; n++) {
      const oracion = screen.getByText(/Oración \d+ de (\d+)/)
      const total = Number(oracion.textContent!.match(/de (\d+)/)![1])
      const botones = screen.getAllByRole('listitem').map((li) => li.querySelector('button')!)
      // Prueba palabras hasta atrapar la que va; las que no van muestran la pista.
      for (const b of botones) {
        if (screen.queryByText(/^¡Atrapada!/)) break
        fireEvent.click(b)
      }
      expect(screen.getByText(/^¡Atrapada!/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: n === total - 1 ? 'Terminar' : 'Siguiente oración' }))
      if (n === total - 1) break
    }
    expect(screen.getByText(/^Atrapaste \d+ palabras a la primera\.$/)).toBeInTheDocument()
  })

  it('Escuchá y tocá: si toca otra, avisa; la correcta deja seguir', () => {
    sinMezclar()
    abrir('Escuchá y tocá')
    const opciones = () => screen.getByRole('list', { name: 'Palabras' }).querySelectorAll('button')
    fireEvent.click(opciones()[1])
    expect(screen.getByRole('status')).toHaveTextContent('Esa no. Escuchala otra vez.')
    fireEvent.click(opciones()[0])
    expect(screen.getByRole('status')).toHaveTextContent('¡Esa es!')
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente palabra' }))
    expect(screen.getByText('Palabra 2 de 8')).toBeInTheDocument()
  })
})
