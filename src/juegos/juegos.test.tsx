import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { armarMision, armarMisionDeUnidad, BANCO_PREPARADO } from '@/mision/mision'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba'
import { JUEGOS, oracionesParaAtrapar, parejasDeMemoria, PAREJAS_POR_NIVEL, parecido, puedeJugar, rondasParaEscuchar } from './datosJuegos'
import { ContextoLogros } from '@/stickers/contextoLogros'
import { PantallaJuegos } from './PantallaJuegos'
import { anotarPartida, leerNivel } from './nivelJuegos'

const PAREJAS_MEMORIA = PAREJAS_POR_NIVEL[1]

// Con este azar, mezclar deja todo en el orden en que venía: las cartas quedan "inglés, castellano" de a pares.
const sinMezclar = () => vi.spyOn(Math, 'random').mockReturnValue(0.999)
afterEach(() => {
  localStorage.clear()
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
    expect(parejas).toHaveLength(PAREJAS_POR_NIVEL[2])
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

const promedio = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

describe('los niveles se ponen más difíciles', () => {
  const misiones = [...BANCO_PREPARADO.temas.map((t) => armarMision(t.id as never)), armarMisionDeUnidad(unidadDePrueba())]

  it('Memoria: 4, 6 y 8 parejas, y las palabras del nivel 3 son más largas que las del 1', () => {
    for (const m of misiones) {
      const n1 = parejasDeMemoria(m, 1)
      const n3 = parejasDeMemoria(m, 3)
      expect(n1, m.tema.id).toHaveLength(PAREJAS_POR_NIVEL[1])
      expect(parejasDeMemoria(m, 2).length, m.tema.id).toBeGreaterThanOrEqual(n1.length)
      expect(n3.length, m.tema.id).toBeGreaterThanOrEqual(PAREJAS_POR_NIVEL[2])
      expect(promedio(n3.map((p) => p.en.length)), m.tema.id).toBeGreaterThanOrEqual(promedio(n1.map((p) => p.en.length)))
    }
  })

  it('Atrapá: nivel 1 con oraciones cortas y 3 opciones; nivel 3 con oraciones del cuento, sin pista y con su traducción', () => {
    for (const m of misiones) {
      const n1 = oracionesParaAtrapar(m, 1)
      const n3 = oracionesParaAtrapar(m, 3)
      for (const o of n1) expect(o.opciones.length).toBeLessThanOrEqual(3)
      // El nivel 1 empieza por la más corta de la tarea.
      expect(n1[0].oracion.split(' ').length).toBeLessThanOrEqual(Math.min(...n1.map((o) => o.oracion.split(' ').length)))
      const delCuento = n3.filter((o) => !o.pista)
      expect(delCuento.length, m.tema.id).toBeGreaterThan(0)
      for (const o of n3) {
        expect(o.oracion.split('___')).toHaveLength(2)
        expect(o.opciones).toContain(o.respuestas[0])
        expect(new Set(o.opciones.map((x) => x.toLowerCase())).size).toBe(o.opciones.length)
      }
    }
  })

  it('Escuchá y tocá: 3, 4 y 6 opciones, y en el nivel 3 se parecen más entre sí', () => {
    for (const m of misiones) {
      const parecidoDe = (nivel: 1 | 3) =>
        promedio(rondasParaEscuchar(m, nivel).flatMap((r) => r.opciones.filter((o) => o !== r.palabra).map((o) => parecido(r.palabra, o))))
      for (const r of rondasParaEscuchar(m, 1)) expect(r.opciones).toHaveLength(3)
      for (const r of rondasParaEscuchar(m, 3)) {
        expect(new Set(r.opciones).size).toBe(6)
        expect(r.opciones).toContain(r.palabra)
      }
      expect(parecidoDe(3), m.tema.id).toBeGreaterThan(parecidoDe(1))
    }
  })

  it('sube con un error como mucho, nunca pasa del 3 y cada tema lleva su propio nivel', () => {
    expect(leerNivel('p1', 'can', 'memoria')).toBe(1)
    expect(anotarPartida('p1', 'can', 'memoria', 2)).toBe(1)
    expect(anotarPartida('p1', 'can', 'memoria', 1)).toBe(2)
    expect(anotarPartida('p1', 'can', 'memoria', 0)).toBe(3)
    expect(anotarPartida('p1', 'can', 'memoria', 0)).toBe(3)
    expect(leerNivel('p1', 'plurales', 'memoria')).toBe(1)
    expect(leerNivel('p1', 'can', 'atrapa')).toBe(1)
    expect(leerNivel('p2', 'can', 'memoria')).toBe(1)
  })
})

const tema = () => ({ clave: 'can', titulo: 'Can / Can’t', mision: armarMision('can') })

const logros = { lograr: vi.fn(), practicar: vi.fn() }

function abrir(juego: string) {
  logros.lograr.mockClear()
  logros.practicar.mockClear()
  render(
    <ContextoLogros.Provider value={logros}>
      <PantallaJuegos perfilId="p1" temas={[tema()]} preferencias={PREFERENCIAS_INICIALES} onSalir={vi.fn()} />
    </ContextoLogros.Provider>,
  )
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${juego}`) }))
}

describe('jugar', () => {
  it('con un solo tema va directo a elegir el juego, y muestra los tres', () => {
    render(<PantallaJuegos perfilId="p1" temas={[tema()]} preferencias={PREFERENCIAS_INICIALES} onSalir={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Elegí un juego' })).toBeInTheDocument()
    for (const j of JUEGOS) expect(screen.getByRole('button', { name: new RegExp(`^${j.titulo}`) })).toBeInTheDocument()
  })

  it('con varios temas primero pregunta con cuál', () => {
    render(
      <PantallaJuegos
        perfilId="p1"
        temas={[tema(), { ...tema(), clave: 'otro', titulo: 'Plurals' }]}
        preferencias={PREFERENCIAS_INICIALES}
        onSalir={vi.fn()}
      />,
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
    // Un error se perdona: sube al nivel 2, que trae más parejas.
    expect(screen.getByRole('status')).toHaveTextContent('¡Subiste al nivel 2!')
    fireEvent.click(screen.getByRole('button', { name: 'Jugar el nivel 2' }))
    expect(screen.getByRole('heading', { name: 'Memoria · Nivel 2' })).toBeInTheDocument()
    expect(cartas()).toHaveLength(PAREJAS_POR_NIVEL[2] * 2)
  })

  it('con más de un error repite el nivel', () => {
    anotarPartida('p1', 'can', 'escucha', 1)
    sinMezclar()
    abrir('Escuchá y tocá')
    expect(screen.getByRole('heading', { name: 'Escuchá y tocá · Nivel 2' })).toBeInTheDocument()
    // Sin mezclar, la que suena es la primera: en cada palabra toca antes la última (error).
    for (let n = 0; n < 8; n++) {
      const botones = screen.getByRole('list', { name: 'Palabras' }).querySelectorAll('button')
      fireEvent.click(botones[botones.length - 1])
      fireEvent.click(botones[0])
      fireEvent.click(screen.getByRole('button', { name: n === 7 ? 'Terminar' : 'Siguiente palabra' }))
    }
    expect(screen.getByText('Reconociste 0 palabras a la primera.')).toBeInTheDocument()
    expect(screen.queryByText(/Subiste/)).not.toBeInTheDocument()
    expect(leerNivel('p1', 'can', 'escucha')).toBe(2)
  })

  it('Escuchá y tocá en el nivel 3: 6 opciones y sin modo Tortuga', () => {
    anotarPartida('p1', 'can', 'escucha', 0)
    anotarPartida('p1', 'can', 'escucha', 0)
    abrir('Escuchá y tocá')
    expect(screen.getByRole('list', { name: 'Palabras' }).querySelectorAll('button')).toHaveLength(6)
    expect(screen.queryByRole('button', { name: /Tortuga/ })).not.toBeInTheDocument()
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
