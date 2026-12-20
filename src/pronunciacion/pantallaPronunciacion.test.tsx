import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PREFERENCIAS_INICIALES } from '@/perfil/perfil'
import { PantallaPronunciacion } from './PantallaPronunciacion'

describe('Practicá cómo suena', () => {
  it('muestra los sonidos de sus temas y los trabalenguas', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />)
    expect(screen.getByRole('button', { name: /th con voz/ })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Trabalenguas' })).getAllByRole('button')).toHaveLength(5)
  })

  it('sin temas trabajados, avisa que los sonidos aparecen después de una Misión', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={[]} onCosto={vi.fn()} onSalir={vi.fn()} />)
    expect(screen.getByText(/Cuando hagas una Misión/)).toBeInTheDocument()
  })

  it('recorre las palabras de un sonido con las caritas y al final festeja; sin micrófono lo dice en voz alta', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />)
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
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={onCosto} onSalir={vi.fn()} />)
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

  it('la velocidad elegida queda marcada', () => {
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={[]} onCosto={vi.fn()} onSalir={vi.fn()} />)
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

  it('después de grabarse, cada palabra se pinta y en vez de caritas hay "Siguiente"', async () => {
    preparar()
    entendido = 'this'
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />)
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Grabarme' })))
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    const sono = screen.getByRole('region', { name: 'Cómo sonó' })
    expect(within(sono).getByRole('listitem')).toHaveTextContent('this: bien')
    expect(sono).toHaveTextContent('¡Se entendió todo!')
    expect(screen.queryByRole('group', { name: '¿Cómo te salió?' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByRole('button', { name: 'Escuchar: that' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Cómo sonó' })).not.toBeInTheDocument()
  })

  it('sin reconocedor: avisa que graba y que grabó, las caritas aparecen después y dice que no puede corregir', async () => {
    preparar()
    vi.stubGlobal('SpeechRecognition', undefined)
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={vi.fn()} onSalir={vi.fn()} />)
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
    render(<PantallaPronunciacion preferencias={PREFERENCIAS_INICIALES} temas={['to-be']} onCosto={onCosto} onSalir={vi.fn()} />)
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: /th con voz/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Grabarme' }))
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }))
    expect(screen.getByRole('region', { name: 'Cómo sonó' })).toHaveTextContent(/this: a practicar.*Tortuga/)
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(onCosto).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'sonido' }), 'this')
  })
})
