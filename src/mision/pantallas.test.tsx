import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EJERCICIOS, type Ejercicio, type EjercicioDeUnidad } from '@/contenido'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { armarMision, mezclarBloques, opcionesDeCorreccion } from './mision'
import { PantallaMision } from './PantallaMision'
import { contestarBienElCuento } from './pruebasCuento'
import { TarjetaEjercicio } from './TarjetaEjercicio'
import { clipsDeKaty, versionesDe } from '@/voz/catalogo'

const boton = (nombre: string | RegExp) => screen.getByRole('button', { name: nombre })

/** Resuelve bien el ejercicio que está en pantalla, como lo haría la alumna. */
function resolverBien(e: EjercicioDeUnidad) {
  if (e.tipo === 'completar') {
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Opciones' })).getByRole('button', { name: e.respuestas.find((r) => e.opciones.includes(r))! }),
    )
  } else if (e.tipo === 'ordenar') {
    const mezclados = mezclarBloques(e.bloques, e.id)
    for (const b of e.bloques) {
      const i = mezclados.indexOf(b)
      fireEvent.click(
        screen.getAllByRole('button', { name: new RegExp(`tocá para ponerlo`) }).find((el) => el.textContent?.startsWith(mezclados[i].texto))!,
      )
    }
    fireEvent.click(boton('Comprobar la oración'))
  } else {
    fireEvent.click(within(screen.getByRole('group', { name: 'Palabras de la oración' })).getAllByRole('button')[e.indiceError])
    fireEvent.click(within(screen.getByRole('group', { name: '¿Cómo va bien?' })).getByRole('button', { name: e.correccion }))
  }
}

function equivocarse(e: Extract<Ejercicio, { tipo: 'completar' }>) {
  const mala = e.opciones.find((o) => !e.respuestas.includes(o))!
  fireEvent.click(within(screen.getByRole('group', { name: 'Opciones' })).getByRole('button', { name: mala }))
}

const completar = EJERCICIOS.find((e): e is Extract<Ejercicio, { tipo: 'completar' }> => e.id === 'tb-c1')!
/** Uno que ya tiene la pista en dos escalones (adónde mirar y un ejemplo parecido). */
const conEjemplo = EJERCICIOS.find((e): e is Extract<Ejercicio, { tipo: 'completar' }> => e.id === 'cn-c1')!
/** El texto de la pista amarilla (las palabras en inglés van en negrita, en pedazos aparte). */
const pistaEnPantalla = () => screen.queryByText('Pista:')?.parentElement?.textContent ?? ''

describe('TarjetaEjercicio', () => {
  it('al equivocarse no castiga: al primer error muestra la pista y al segundo un ejemplo parecido', () => {
    const onTerminado = vi.fn()
    render(
      <TarjetaEjercicio
        ejercicio={conEjemplo}
        conAyuda
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={vi.fn()}
        idiomaKaty="ambos"
        onTerminado={onTerminado}
      />,
    )
    equivocarse(conEjemplo)
    expect(screen.getByRole('status')).toHaveTextContent('Casi. Probá otra vez.')
    expect(pistaEnPantalla()).toBe(`Pista: ${conEjemplo.pista}`)
    // Las palabras en inglés de la pista van en negrita.
    expect(screen.getAllByText('can').some((el) => el.tagName === 'STRONG')).toBe(true)
    expect(screen.queryByText('Mirá este parecido:')).toBeNull()

    // La opción ya probada queda desactivada; se escribe otra mal para el segundo error.
    fireEvent.change(screen.getByLabelText('O escribila'), { target: { value: 'zzz' } })
    fireEvent.click(boton('Comprobar'))
    expect(screen.getByText('Mirá este parecido:')).toBeInTheDocument()
    expect(screen.getByText(conEjemplo.pistaEjemplo!.en)).toBeInTheDocument()
    expect(screen.getByText(`(${conEjemplo.pistaEjemplo!.es})`)).toBeInTheDocument()

    resolverBien(conEjemplo)
    fireEvent.click(boton('Siguiente'))
    expect(onTerminado).toHaveBeenCalledWith({ aciertoPrimerIntento: false, pistasUsadas: 2, resuelto: true }, 3)
  })

  it('con teclado el foco no se pierde: al errar pasa a lo que queda por probar y al acertar va a "Siguiente"', () => {
    render(
      <TarjetaEjercicio
        ejercicio={completar}
        conAyuda
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={vi.fn()}
        idiomaKaty="ambos"
        onTerminado={vi.fn()}
      />,
    )
    const mala = within(screen.getByRole('group', { name: 'Opciones' })).getByRole('button', {
      name: completar.opciones.find((o) => !completar.respuestas.includes(o))!,
    })
    mala.focus()
    fireEvent.click(mala)
    expect(mala).toBeDisabled()
    expect(document.activeElement).not.toBe(mala)
    expect(within(screen.getByRole('group', { name: 'Opciones' })).getAllByRole('button')).toContain(document.activeElement)
    resolverBien(completar)
    expect(boton('Siguiente')).toHaveFocus()
  })

  it('"¿No entendí?" muestra la pista y una ayuda de Katy', () => {
    render(
      <TarjetaEjercicio
        ejercicio={completar}
        conAyuda
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={vi.fn()}
        idiomaKaty="ambos"
        onTerminado={vi.fn()}
      />,
    )
    fireEvent.click(boton('¿No entendí?'))
    expect(pistaEnPantalla()).toBe(`Pista: ${completar.pista}`)
  })

  it('en "Probá sola" no hay pistas, pero se puede pasar al siguiente', () => {
    const onTerminado = vi.fn()
    render(
      <TarjetaEjercicio
        ejercicio={completar}
        conAyuda={false}
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={vi.fn()}
        idiomaKaty="ambos"
        onTerminado={onTerminado}
      />,
    )
    expect(screen.queryByRole('button', { name: '¿No entendí?' })).toBeNull()
    equivocarse(completar)
    fireEvent.click(boton('Pasar al siguiente'))
    // Antes de seguir ve cómo iba, con su traducción; el ejercicio ya no se puede tocar.
    expect(onTerminado).not.toHaveBeenCalled()
    expect(screen.getByText(completar.traduccion)).toBeInTheDocument()
    expect(screen.getByText(/mañana la practicás otra vez/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Opciones' })).toBeNull()
    expect(boton('Siguiente')).toHaveFocus()
    fireEvent.click(boton('Siguiente'))
    expect(onTerminado).toHaveBeenCalledWith({ aciertoPrimerIntento: false, pistasUsadas: 0, resuelto: false }, 1)
  })

  it('ordenar: tocar un bloque lo sube y tocarlo de nuevo lo baja', () => {
    const e = EJERCICIOS.find((x) => x.tipo === 'ordenar')!
    render(
      <TarjetaEjercicio ejercicio={e} conAyuda numero={1} total={3} decir={vi.fn()} reproducir={vi.fn()} idiomaKaty="ambos" onTerminado={vi.fn()} />,
    )
    expect(boton('Comprobar la oración')).toBeDisabled()
    const primero = screen.getAllByRole('button', { name: /tocá para ponerlo/ })[0]
    fireEvent.click(primero)
    expect(screen.getAllByRole('button', { name: /tocá para sacarlo/ })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /tocá para sacarlo/ }))
    expect(screen.queryAllByRole('button', { name: /tocá para sacarlo/ })).toHaveLength(0)
  })

  it('encontrar el error: tocar una palabra correcta cuenta como intento y no se puede volver a tocar', () => {
    const e = EJERCICIOS.find((x): x is Extract<Ejercicio, { tipo: 'encontrar-error' }> => x.tipo === 'encontrar-error')!
    render(
      <TarjetaEjercicio ejercicio={e} conAyuda numero={1} total={3} decir={vi.fn()} reproducir={vi.fn()} idiomaKaty="ambos" onTerminado={vi.fn()} />,
    )
    const otra = e.indiceError === 0 ? 1 : 0
    const palabras = within(screen.getByRole('group', { name: 'Palabras de la oración' })).getAllByRole('button')
    fireEvent.click(palabras[otra])
    expect(palabras[otra]).toBeDisabled()
    expect(opcionesDeCorreccion(e)).toContain(e.correccion)
  })

  it('encontrar el error: muestra 4 opciones y la corrección también se puede escribir', () => {
    const e = EJERCICIOS.find((x): x is Extract<Ejercicio, { tipo: 'encontrar-error' }> => x.tipo === 'encontrar-error')!
    const onTerminado = vi.fn()
    render(
      <TarjetaEjercicio
        ejercicio={e}
        conAyuda
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={vi.fn()}
        idiomaKaty="ambos"
        onTerminado={onTerminado}
      />,
    )
    fireEvent.click(within(screen.getByRole('group', { name: 'Palabras de la oración' })).getAllByRole('button')[e.indiceError])
    expect(within(screen.getByRole('group', { name: '¿Cómo va bien?' })).getAllByRole('button')).toHaveLength(4)
    fireEvent.change(screen.getByLabelText('O escribila'), { target: { value: ` ${e.correccion.toUpperCase()} ` } })
    fireEvent.click(screen.getByRole('button', { name: 'Comprobar' }))
    expect(screen.getByText('Así queda bien.')).toBeInTheDocument()
  })
})

describe('TarjetaEjercicio: lo que dice Katy', () => {
  /** Los textos que se mandaron a reproducir en cada llamada. */
  const textos = (reproducir: ReturnType<typeof vi.fn>) => reproducir.mock.calls.map(([clips]) => (clips as { texto: string }[]).map((c) => c.texto))
  // Cada frase tiene varias versiones que se turnan: vale cualquiera de ese momento.
  const versiones = (id: string, idioma: 'ambos' | 'es' = 'ambos') => versionesDe(id).map((v) => clipsDeKaty(v, idioma).map((c) => c.texto))

  it('anima al equivocarse, avisa la pista y festeja con la oración en inglés al final', () => {
    const reproducir = vi.fn()
    render(
      <TarjetaEjercicio
        ejercicio={completar}
        conAyuda
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={reproducir}
        idiomaKaty="ambos"
        onTerminado={vi.fn()}
      />,
    )
    equivocarse(completar)
    fireEvent.change(screen.getByLabelText('O escribila'), { target: { value: 'zzz' } })
    fireEvent.click(boton('Comprobar'))
    resolverBien(completar)
    const dichas = textos(reproducir)
    expect(dichas).toHaveLength(3)
    // Primer error: "casi" y que le deja una pista. Segundo: otra vez que le deja ayuda.
    expect(versiones('casi')).toContainEqual(dichas[0].slice(0, 2))
    expect(versiones('ayuda-pista')).toContainEqual(dichas[0].slice(2))
    expect(versiones('ayuda-pista')).toContainEqual(dichas[1])
    expect(dichas[2]).toEqual([expect.any(String), expect.any(String), 'She is my best friend.'])
    // Lo que dice sola no suena en modo bajo estímulo.
    expect(reproducir.mock.calls.every(([, opciones]) => opciones?.auto === true)).toBe(true)
  })

  it('en castellano dice una sola frase y la pista se puede escuchar, con el inglés en voz inglesa', () => {
    const reproducir = vi.fn()
    render(
      <TarjetaEjercicio
        ejercicio={completar}
        conAyuda
        numero={1}
        total={3}
        decir={vi.fn()}
        reproducir={reproducir}
        idiomaKaty="es"
        onTerminado={vi.fn()}
      />,
    )
    fireEvent.click(boton('¿No entendí?'))
    expect(versiones('ayuda-pista', 'es')).toContainEqual(textos(reproducir)[0])
    fireEvent.click(boton('Escuchar la pista'))
    // Las pistas ya no tienen grabación entera: el castellano y el inglés suenan cada uno con su voz.
    const clips = reproducir.mock.calls.at(-1)![0] as { texto: string; idioma: string }[]
    expect(clips[0]).toMatchObject({ idioma: 'es', texto: expect.stringMatching(/^Mirá la primera palabra/) })
    expect(clips.some((c) => c.idioma === 'en' && /^she/i.test(c.texto))).toBe(true)
  })
})

describe('PantallaMision: Katy presenta cada estación', () => {
  it('habla sola al entrar, salvo en modo bajo estímulo', () => {
    const play = vi.spyOn(window.HTMLMediaElement.prototype, 'play')
    const props = { perfilId: 'p1', inicial: armarMision('can'), onIntento: vi.fn(), onTerminar: vi.fn(), onSalir: vi.fn() }
    const { unmount } = render(<PantallaMision {...props} preferencias={{ ...PREFERENCIAS_INICIALES, bajoEstimulo: true }} />)
    expect(play).not.toHaveBeenCalled()
    unmount()
    render(<PantallaMision {...props} preferencias={PREFERENCIAS_INICIALES} />)
    expect(play).toHaveBeenCalledTimes(1)
    play.mockRestore()
  })
})

describe('PantallaMision en un tema ya terminado', () => {
  it('el mapa se abre libre: se va directo al cuento, y "Empezar de nuevo" vuelve a bloquear', () => {
    const mision = armarMision('can')
    render(
      <PantallaMision
        perfilId="p1"
        preferencias={PREFERENCIAS_INICIALES}
        inicial={mision}
        terminada
        onIntento={vi.fn()}
        onTerminar={vi.fn()}
        onSalir={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: /bloqueada/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Cuento/ }))
    expect(screen.getByRole('heading', { name: mision.cuento!.titulo })).toBeInTheDocument()

    fireEvent.click(boton('Empezar de nuevo'))
    expect(screen.getAllByRole('button', { name: /bloqueada/ }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).toBeNull()
  })
})

describe('PantallaMision: dónde queda la pantalla y qué se repite', () => {
  const abrirTerminada = () =>
    render(
      <PantallaMision
        perfilId="p1"
        preferencias={PREFERENCIAS_INICIALES}
        inicial={armarMision('can')}
        terminada
        onIntento={vi.fn()}
        onTerminar={vi.fn()}
        onSalir={vi.fn()}
      />,
    )
  afterEach(() => localStorage.clear())

  it('al pasar de ejercicio no vuelve al camino: queda en la consigna', () => {
    const lugares: Element[] = []
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function () {
      lugares.push(this)
    }
    try {
      abrirTerminada()
      fireEvent.click(screen.getByRole('button', { name: /Practicá con ayuda/ }))
      expect(lugares.at(-1)?.querySelector('img')).not.toBeNull() // la hoja de la estación
      const arriba = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
      const antes = lugares.length
      resolverBien(armarMision('can').estaciones[2].ejercicios[0])
      fireEvent.click(boton('Siguiente'))
      expect(lugares).toHaveLength(antes + 1)
      expect(lugares.at(-1)?.firstElementChild).toBe(document.getElementById('consigna')!.closest('section'))
      expect(arriba).not.toHaveBeenCalled()
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('en un tema terminado, volver a entrar a una estación trae otro ejercicio primero', () => {
    abrirTerminada()
    const entrar = (cual: RegExp) => {
      fireEvent.click(screen.getByRole('button', { name: cual }))
      return document.querySelector('section[aria-labelledby="consigna"]')!.textContent
    }
    const primera = entrar(/Probá sola/)
    entrar(/Practicá con ayuda/)
    expect(entrar(/Probá sola/)).not.toBe(primera)
  })
})

describe('PantallaMision (punta a punta, sin IA)', () => {
  it('recorre las 6 estaciones (con el cuento), guarda un intento por ejercicio y termina', () => {
    const onIntento = vi.fn()
    const onTerminar = vi.fn()
    render(
      <PantallaMision
        perfilId="p1"
        preferencias={PREFERENCIAS_INICIALES}
        inicial={armarMision('can')}
        onIntento={onIntento}
        onTerminar={onTerminar}
        onSalir={vi.fn()}
      />,
    )
    const mision = armarMision('can')

    fireEvent.click(boton('Seguir')) // Explorá
    // Escuchá y mirá: 6 ejemplos (o los que haya).
    for (let i = 1; i < 6 && screen.queryByRole('button', { name: 'Siguiente ejemplo' }); i++) fireEvent.click(boton('Siguiente ejemplo'))
    fireEvent.click(boton('Seguir')) // Escuchá y mirá

    for (const estacion of mision.estaciones.filter((e) => e.ejercicios.length)) {
      for (const e of estacion.ejercicios) {
        resolverBien(e)
        fireEvent.click(boton('Siguiente'))
      }
    }

    // Cuento: sus 5 preguntas, respondidas bien.
    expect(screen.getByRole('heading', { name: mision.cuento!.titulo })).toBeInTheDocument()
    contestarBienElCuento(mision.cuento!)

    expect(screen.getByRole('heading', { name: /Ahora hacé tu tarea vos sola/ })).toBeInTheDocument()
    expect(onIntento).toHaveBeenCalledTimes(6)
    expect(onIntento.mock.calls.every(([i]) => i.perfilId === 'p1' && i.aciertoPrimerIntento && i.resuelto)).toBe(true)
    expect(onIntento.mock.calls.map(([i]) => i.estacion)).toEqual(['practica', 'practica', 'practica', 'proba', 'proba', 'proba'])
    // Con el ejercicio entero, para que el cuaderno anote su estructura y su palabra.
    expect(onIntento.mock.calls.every(([i, e]) => i.ejercicioId === e.id)).toBe(true)

    fireEvent.click(boton('Terminar la Misión'))
    expect(onTerminar).toHaveBeenCalledWith('can')
  })

  it('si "Practicá con ayuda" cuesta, suma un repaso de Verb To Be antes de "Probá sola"', () => {
    render(
      <PantallaMision
        perfilId="p1"
        preferencias={PREFERENCIAS_INICIALES}
        inicial={armarMision('can')}
        onIntento={vi.fn()}
        onTerminar={vi.fn()}
        onSalir={vi.fn()}
      />,
    )
    fireEvent.click(boton('Seguir'))
    // Escuchá y mirá: 6 ejemplos (o los que haya).
    for (let i = 1; i < 6 && screen.queryByRole('button', { name: 'Siguiente ejemplo' }); i++) fireEvent.click(boton('Siguiente ejemplo'))
    fireEvent.click(boton('Seguir'))
    for (const e of armarMision('can').estaciones[2].ejercicios) {
      fireEvent.click(boton('¿No entendí?'))
      resolverBien(e)
      fireEvent.click(boton('Siguiente'))
    }
    expect(screen.getByText(/Antes de probar sola, repasemos/)).toBeInTheDocument()
    expect(screen.getAllByLabelText(/Estación 4: Repaso: Verb To Be/).length).toBeGreaterThan(0)
  })
})
