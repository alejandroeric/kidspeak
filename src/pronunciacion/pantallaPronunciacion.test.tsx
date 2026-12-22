import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { armarMision } from '@/mision/mision'
import { claveDeFrase, practicaDelCuaderno } from './practicas'
import { PantallaPronunciacion } from './PantallaPronunciacion'

const BASE = { perfilId: 'p1', trabalenguas: [], escribiendo: [], onPracticarTema: () => {} }

describe('Practicá cómo suena', () => {
  it('muestra los sonidos de sus temas y los trabalenguas', () => {
    render(
      <PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: /th con voz/ })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Trabalenguas' })).getAllByRole('button')).toHaveLength(5)
  })

  it('sin temas trabajados, avisa que los sonidos aparecen después de una Misión', () => {
    render(<PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={[]} onCosto={vi.fn()} onSalir={vi.fn()} />)
    expect(screen.getByText(/Cuando hagas una Misión/)).toBeInTheDocument()
  })

  it('recorre las palabras de un sonido con las caritas y al final festeja; sin micrófono lo dice en voz alta', () => {
    render(
      <PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    expect(screen.getByRole('region', { name: 'Consejo de Katy' })).toHaveTextContent(/lengua/)
    expect(screen.getByText('Acá no puedo usar el micrófono. Decilo en voz alta y después elegí cómo te salió.')).toBeInTheDocument()
    for (const palabra of ['this', 'that', 'mother', 'they']) {
      expect(screen.getByRole('button', { name: `Escuchar: ${palabra}` })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Me salió bien' }))
    }
    expect(screen.getByText('¡Lo dijiste todo en voz alta!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Practicar otra cosa' }))
    expect(screen.getByRole('heading', { name: 'Trabalenguas' })).toBeInTheDocument()
  })

  it('lo que costó o no salió va al cuaderno, y lo dice; lo demás no', () => {
    const onCosto = vi.fn()
    render(
      <PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={onCosto} onSalir={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    fireEvent.click(screen.getByRole('button', { name: 'No me salió' })) // this
    expect(screen.getByText(/Guardé/)).toHaveTextContent('Guardé this en tu cuaderno.')
    fireEvent.click(screen.getByRole('button', { name: 'Más o menos' })) // that
    fireEvent.click(screen.getByRole('button', { name: 'Me costó' })) // mother
    fireEvent.click(screen.getByRole('button', { name: 'Me salió bien' })) // they
    expect(onCosto.mock.calls.map(([practica, frase]) => [practica.tipo, frase])).toEqual([
      ['sonido', 'this'],
      ['sonido', 'mother'],
    ])
    expect(screen.getByText(/Guardé en tu cuaderno/)).toHaveTextContent('this, mother')
  })

  it('de un tema trae 4 palabras y 2 frases con traducción; la última también pregunta y la próxima vez salen otras', () => {
    localStorage.clear()
    const onCosto = vi.fn()
    const can = { clave: 'can', titulo: 'Can', nombreEs: 'Poder', misiones: [armarMision('can')] }
    render(<PantallaPronunciacion {...BASE} paraDecir={[can]} preferencias={PREFERENCIAS_INICIALES} temas={[]} onCosto={onCosto} onSalir={vi.fn()} />)
    const tanda = () => {
      fireEvent.click(within(screen.getByRole('region', { name: 'Palabras y frases de un tema' })).getByRole('button', { name: /Can/ }))
      const dichas: string[] = []
      for (const contador of ['Palabra 1', 'Palabra 2', 'Palabra 3', 'Palabra 4', 'Frase 5', 'Frase 6']) {
        expect(screen.getByText(`${contador} de 6`)).toBeInTheDocument()
        dichas.push(
          screen
            .getByRole('button', { name: /^Escuchar: / })
            .getAttribute('aria-label')!
            .slice('Escuchar: '.length),
        )
        fireEvent.click(screen.getByRole('button', { name: contador === 'Frase 6' ? 'Me costó' : 'Me salió bien' }))
      }
      fireEvent.click(screen.getByRole('button', { name: 'Practicar otra cosa' }))
      return dichas
    }
    const primera = tanda()
    expect(onCosto).toHaveBeenCalledTimes(1)
    expect(onCosto).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'tema' }), primera[5])
    expect(tanda().filter((f) => primera.includes(f))).toEqual([])
  })

  it('elegir un tema pide sus trabalenguas; cuando llegan se dicen de a 3, cada uno con el consejo de su sonido', () => {
    localStorage.clear()
    const onPracticarTema = vi.fn()
    const onCosto = vi.fn()
    const can = { clave: 'can', titulo: 'Can', misiones: [armarMision('can')] }
    const pantalla = (cambios: object) => (
      <PantallaPronunciacion
        {...BASE}
        paraDecir={[can]}
        preferencias={PREFERENCIAS_INICIALES}
        temas={[]}
        onCosto={onCosto}
        onSalir={vi.fn()}
        onPracticarTema={onPracticarTema}
        {...cambios}
      />
    )
    const { rerender } = render(pantalla({}))
    fireEvent.click(screen.getByRole('button', { name: 'Can' }))
    expect(onPracticarTema).toHaveBeenCalledWith(can)
    fireEvent.click(screen.getByRole('button', { name: 'Elegir otra' }))
    rerender(pantalla({ escribiendo: ['can'] }))
    expect(screen.getByRole('status')).toHaveTextContent('Katy está escribiendo trabalenguas de Can.')

    const contenido = [
      { texto: 'She can wash six shiny shoes.', traduccion: 'Ella puede lavar seis zapatos brillantes.', sonido: 'sh' },
      { texto: 'Five very big bears can jump.', traduccion: 'Cinco osos muy grandes saben saltar.', sonido: 'v-b' },
      { texto: 'A happy hen can hop high.', traduccion: 'Una gallina contenta sabe saltar alto.', sonido: 'h-aspirada' },
      { texto: 'Fish can push shells.', traduccion: 'Los peces pueden empujar caracoles.', sonido: 'sh' },
    ]
    rerender(pantalla({ trabalenguas: [{ tema: 'can', intentos: 1, contenido }] }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /4 trabalenguas de este tema/ }))
    expect(screen.getByText('Trabalenguas 1 de 3')).toBeInTheDocument()
    expect(screen.getByText('Ella puede lavar seis zapatos brillantes.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Consejo de Katy' })).toHaveTextContent(/shhh/)
    fireEvent.click(screen.getByRole('button', { name: 'Me costó' }))
    // Va al cuaderno entero y de ahí vuelve con el mismo consejo.
    const [practica, frase] = onCosto.mock.calls[0]
    const clave = claveDeFrase(practica, frase)
    expect(clave).toBe('She can wash six shiny shoes.')
    expect(practicaDelCuaderno(clave, practica.id)).toMatchObject({ frase, practica: { tipo: 'trabalenguas', consejo: practica.consejo } })
    fireEvent.click(screen.getByRole('button', { name: 'Me salió bien' }))
    fireEvent.click(screen.getByRole('button', { name: 'Me salió bien' }))
    // La próxima empieza por el que faltaba.
    fireEvent.click(screen.getByRole('button', { name: 'Practicar otra cosa' }))
    fireEvent.click(screen.getByRole('button', { name: /4 trabalenguas de este tema/ }))
    expect(screen.getByRole('button', { name: 'Escuchar: Fish can push shells.' })).toBeInTheDocument()
  })

  it('la velocidad elegida queda marcada', () => {
    render(<PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={[]} onCosto={vi.fn()} onSalir={vi.fn()} />)
    fireEvent.click(screen.getAllByRole('button', { name: /She sees six shiny shells/ })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Conejo' }))
    expect(screen.getByRole('button', { name: 'Conejo' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('Practicá cómo suena: colores por palabra', () => {
  // Micrófono y reconocedor en la compu, de mentira.
  class GrabadorFalso {
    state = 'inactive'
    mimeType = 'audio/webm'
    stream = { getTracks: () => [{ stop: () => {} }] }
    ondataavailable: ((e: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    start() {
      this.state = 'recording'
    }
    stop() {
      this.state = 'inactive'
      this.onstop?.()
    }
  }
  let entendido = 'this'
  class ReconocedorFalso {
    static available = async () => 'available'
    lang = ''
    processLocally = false
    interimResults = false
    continuous = false
    maxAlternatives = 1
    onresult: ((e: unknown) => void) | null = null
    onerror: ((e: unknown) => void) | null = null
    onend: (() => void) | null = null
    start() {}
    stop() {
      this.onresult?.({ results: [Object.assign([{ transcript: entendido, confidence: 0.9 }], { isFinal: true })] })
      this.onend?.()
    }
    abort() {}
  }
  const preparar = () => {
    vi.stubGlobal('MediaRecorder', GrabadorFalso)
    vi.stubGlobal('SpeechRecognition', ReconocedorFalso)
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] }) },
      configurable: true,
    })
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
  }
  afterEach(() => vi.unstubAllGlobals())

  it('después de grabarse, cada palabra se pinta y también elige cómo le salió', async () => {
    preparar()
    entendido = 'this'
    render(
      <PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />,
    )
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Grabarme' })))
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    const sono = screen.getByRole('region', { name: 'Cómo sonó' })
    expect(within(sono).getByRole('listitem')).toHaveTextContent('this: bien')
    expect(sono).toHaveTextContent('¡Se entendió todo!')
    fireEvent.click(within(screen.getByRole('group', { name: '¿Cómo te salió?' })).getByRole('button', { name: 'Me salió bien' }))
    expect(screen.getByRole('button', { name: 'Escuchar: that' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Cómo sonó' })).not.toBeInTheDocument()
  })

  it('sin reconocedor: avisa que graba y que grabó, las caritas aparecen después y dice que no puede corregir', async () => {
    preparar()
    vi.stubGlobal('SpeechRecognition', undefined)
    render(
      <PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />,
    )
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    expect(screen.queryByRole('group', { name: '¿Cómo te salió?' })).not.toBeInTheDocument()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Grabarme' })))
    expect(screen.getByText('Estoy grabando: ¡hablá ahora!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    expect(screen.getByText('¡Listo, ya te grabé!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comparar' })).toBeInTheDocument()
    expect(screen.getByText(/la compu no puede corregirte/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: '¿Cómo te salió?' })).getAllByRole('button')).toHaveLength(4)
  })

  it('lo que no se parece queda en naranja suave, con un consejo y sin retar', async () => {
    preparar()
    const onCosto = vi.fn()
    entendido = 'banana'
    render(
      <PantallaPronunciacion {...BASE} paraDecir={[]} preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={onCosto} onSalir={vi.fn()} />,
    )
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Grabarme' }))
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    expect(screen.getByRole('region', { name: 'Cómo sonó' })).toHaveTextContent(/this: a practicar.*Tortuga/)
    // Quedó en naranja: va al cuaderno aunque a ella le parezca que le salió.
    expect(screen.getByText('La guardo en tu cuaderno para practicarla otro día.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Me salió bien' }))
    expect(onCosto).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'sonido' }), 'this')
  })
})
