import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { armarMision, armarMisionDeUnidad, BANCO_PREPARADO, conExtra } from '@/mision/mision'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba'
import { JUEGOS, oracionesParaAtrapar, parejasDeMemoria, PAREJAS_POR_NIVEL, parecido, puedeJugar, rondasParaEscuchar } from './datosJuegos'
import { ContextoLogros } from '@/stickers/contextoLogros'
import { PantallaJuegos } from './PantallaJuegos'
import { anotarPartida, anotarVistas, leerNivel, leerVistas } from './nivelJuegos'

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
    for (const m of misiones) for (const j of JUEGOS) expect(puedeJugar([m], j.id), `${m.tema.id}: ${j.id}`).toBe(true)
  })

  it('Memoria: parejas del cuento sin palabras chiquitas ni traducciones repetidas', () => {
    const parejas = parejasDeMemoria({ misiones: [armarMision('can')] })
    expect(parejas).toHaveLength(PAREJAS_POR_NIVEL[2])
    expect(parejas.map((p) => p.en)).not.toContain('the')
    expect(new Set(parejas.map((p) => p.es)).size).toBe(parejas.length)
  })

  it('Atrapá: oraciones de los ejercicios y del cuento, con un hueco y sin repetir', () => {
    const m = armarMision('can')
    const oraciones = oracionesParaAtrapar({ misiones: [m] })
    expect(oraciones).toHaveLength(6)
    for (const o of oraciones) {
      expect(o.oracion.split('___')).toHaveLength(2)
      expect(
        o.opciones.some((x) => o.respuestas.includes(x)),
        o.oracion,
      ).toBe(true)
    }
    expect(new Set(oraciones.map((o) => o.oracion)).size).toBe(oraciones.length)
  })

  it('Escuchá y tocá: 4 opciones distintas y una es la que suena', () => {
    for (const r of rondasParaEscuchar({ misiones: [armarMision('plurales')] })) {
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
      const n1 = parejasDeMemoria({ misiones: [m] }, 1)
      const n3 = parejasDeMemoria({ misiones: [m] }, 3)
      expect(n1, m.tema.id).toHaveLength(PAREJAS_POR_NIVEL[1])
      expect(parejasDeMemoria({ misiones: [m] }, 2).length, m.tema.id).toBeGreaterThanOrEqual(n1.length)
      expect(n3.length, m.tema.id).toBeGreaterThanOrEqual(PAREJAS_POR_NIVEL[2])
      expect(promedio(n3.map((p) => p.en.length)), m.tema.id).toBeGreaterThanOrEqual(promedio(n1.map((p) => p.en.length)))
    }
  })

  it('Atrapá: nivel 1 con oraciones cortas y 3 opciones; nivel 3 con oraciones del cuento, sin pista y con su traducción', () => {
    for (const m of misiones) {
      const n1 = oracionesParaAtrapar({ misiones: [m] }, 1)
      const n3 = oracionesParaAtrapar({ misiones: [m] }, 3)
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
        promedio(
          rondasParaEscuchar({ misiones: [m] }, nivel).flatMap((r) => r.opciones.filter((o) => o !== r.palabra).map((o) => parecido(r.palabra, o))),
        )
      for (const r of rondasParaEscuchar({ misiones: [m] }, 1)) expect(r.opciones).toHaveLength(3)
      for (const r of rondasParaEscuchar({ misiones: [m] }, 3)) {
        expect(new Set(r.opciones).size).toBe(6)
        expect(r.opciones).toContain(r.palabra)
      }
      expect(parecidoDe(3), m.tema.id).toBeGreaterThan(parecidoDe(1))
    }
  })

  it('sube con un error como mucho, nunca pasa del 3 y cada tema lleva su propio nivel', () => {
    expect(leerNivel('p1', 'can', 'escucha')).toBe(1)
    expect(anotarPartida('p1', 'can', 'escucha', 2)).toBe(1)
    expect(anotarPartida('p1', 'can', 'escucha', 1)).toBe(2)
    expect(anotarPartida('p1', 'can', 'escucha', 0)).toBe(3)
    expect(anotarPartida('p1', 'can', 'escucha', 0)).toBe(3)
    expect(leerNivel('p1', 'plurales', 'escucha')).toBe(1)
    expect(leerNivel('p1', 'can', 'atrapa')).toBe(1)
    expect(leerNivel('p2', 'can', 'escucha')).toBe(1)
  })

  it('Memoria sube siempre que junta todas: buscar dónde están no es un error', () => {
    expect(anotarPartida('p1', 'can', 'memoria', 7)).toBe(2)
    expect(anotarPartida('p1', 'can', 'memoria', 12)).toBe(3)
  })
})

describe('material nuevo', () => {
  it('Atrapá también usa las oraciones nuevas del tema', () => {
    const can = armarMision('can')
    const e = can.propios.find((x) => x.tema === 'can' && x.tipo === 'completar')!
    const nuevo = { ...e, id: 'extra-can-1', oracion: 'My cat ___ climb.' } as typeof e
    const vistas = oracionesParaAtrapar({ misiones: [can], vistas: [] }, 2).map((o) => o.oracion)
    const m = conExtra(can, { id: 'x', material: { ejercicios: [nuevo], preguntas: [] } })
    expect(oracionesParaAtrapar({ misiones: [m], vistas }, 2).map((o) => o.oracion)).toContain('My cat ___ climb.')
  })
})

describe('las partidas no se repiten', () => {
  const can = armarMision('can')
  const apoyo = (['to-be', 'plurales', 'present-simple', 'have-got'] as const).map((t) => armarMision(t))
  const partida = {
    memoria: (vistas: string[], nivel: 1 | 2 | 3) => parejasDeMemoria({ misiones: [can], apoyo, vistas }, nivel).map((p) => p.en),
    atrapa: (vistas: string[], nivel: 1 | 2 | 3) => oracionesParaAtrapar({ misiones: [can], apoyo, vistas }, nivel).map((o) => o.oracion),
    escucha: (vistas: string[], nivel: 1 | 2 | 3) => rondasParaEscuchar({ misiones: [can], apoyo, vistas }, nivel).map((x) => x.palabra),
  }
  const delTema = {
    memoria: new Set(can.cuento!.glosario.map((g) => g.en)),
    atrapa: null,
    escucha: new Set([...can.tema.vocabulario, ...can.cuento!.glosario.map((g) => g.en)]),
  }

  it('cada partida trae cosas nuevas: a lo sumo la mitad es de antes, y siempre queda la mitad del tema', () => {
    for (const j of ['memoria', 'atrapa', 'escucha'] as const)
      for (const nivel of [1, 2, 3] as const) {
        let vistas: string[] = []
        let anterior: string[] = []
        for (let n = 0; n < 5; n++) {
          const sale = partida[j](vistas, nivel)
          const cual = `${j}, nivel ${nivel}, partida ${n + 1}`
          expect(new Set(sale).size, cual).toBe(sale.length)
          expect(sale.filter((x) => anterior.includes(x)).length, cual).toBeLessThanOrEqual(Math.ceil(sale.length / 2))
          expect(sale.filter((x) => vistas.includes(x)).length, cual).toBeLessThanOrEqual(Math.ceil(sale.length / 2))
          const tema = delTema[j]
          if (tema) expect(sale.filter((x) => tema.has(x)).length, cual).toBeGreaterThanOrEqual(Math.floor(sale.length / 2))
          vistas = [...vistas.filter((v) => !sale.includes(v)), ...sale]
          anterior = sale
        }
      }
  })

  it('recuerda lo que salió, por juego y tema, lo más nuevo al final', () => {
    anotarVistas('p1', 'can', 'memoria', ['frog', 'fox'])
    anotarVistas('p1', 'can', 'memoria', ['frog', 'tree'])
    expect(leerVistas('p1', 'can', 'memoria')).toEqual(['fox', 'frog', 'tree'])
    expect(leerVistas('p1', 'can', 'atrapa')).toEqual([])
  })
})

const tema = () => ({ clave: 'can', titulo: 'Can / Can’t', misiones: [armarMision('can')] })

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

  it('separa los temas de sus tareas de los demás, y "Mezcla de todo" juega con todos', () => {
    const plurales = { clave: 'plurales', titulo: 'Plurals', misiones: [armarMision('plurales')] }
    render(<PantallaJuegos perfilId="p1" temas={[{ ...tema(), deTarea: true }, plurales]} preferencias={PREFERENCIAS_INICIALES} onSalir={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'De tus tareas' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Más temas' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mezcla de todo' }))
    expect(screen.getByText('Mezcla de todo')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Memoria/ }))
    expect(screen.getAllByRole('button', { name: /boca abajo$/ })).toHaveLength(PAREJAS_MEMORIA * 2)
    // Queda anotado lo que salió, para la próxima.
    expect(leerVistas('p1', 'mezcla', 'memoria')).toHaveLength(PAREJAS_MEMORIA)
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
