import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearReproductor, elegirVoz, paraLaVozEnCastellano } from './reproductor'

// Un <audio> de mentira, para ver qué se pidió y disparar el final o un error a mano.
class AudioFalso {
  static ultimo: AudioFalso
  src = ''
  playbackRate = 1
  defaultPlaybackRate = 1
  preservesPitch = false
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  play = vi.fn(() => Promise.resolve())
  pause = vi.fn()
  constructor() {
    AudioFalso.ultimo = this
  }
}

const dichos: string[] = []

beforeEach(() => {
  dichos.length = 0
  vi.stubGlobal('Audio', AudioFalso)
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      lang = ''
      rate = 1
      voice = null
      onend: (() => void) | null = null
      text: string
      constructor(text: string) {
        this.text = text
      }
    },
  )
  vi.stubGlobal('speechSynthesis', {
    speak: (f: { text: string; onend: () => void }) => dichos.push(f.text),
    cancel: vi.fn(),
    getVoices: () => [],
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('reproductor', () => {
  it('reproduce en orden y, si un tramo no tiene audio grabado, lo dice la voz de la compu', () => {
    const r = crearReproductor()
    r.reproducir(
      [
        { texto: 'Hi', idioma: 'en', archivo: 'audio/katy/en/hola.mp3' },
        { texto: 'Hola', idioma: 'es' },
      ],
      'en-GB',
    )
    expect(AudioFalso.ultimo.src).toMatch(/audio\/katy\/en\/hola\.mp3$/)
    expect(dichos).toEqual([])
    AudioFalso.ultimo.onended!()
    expect(dichos).toEqual(['Hola'])
  })

  it('si el audio no carga, usa la voz de la compu con el mismo texto', () => {
    crearReproductor().reproducir([{ texto: 'She is my friend.', idioma: 'en', archivo: 'audio/no-esta.mp3' }], 'en-US')
    AudioFalso.ultimo.onerror!()
    expect(dichos).toEqual(['She is my friend.'])
  })

  it('el Modo Tortuga baja la velocidad sin cambiar el tono', () => {
    crearReproductor().reproducir([{ texto: 'I can swim.', idioma: 'en', archivo: 'audio/ingles/en/i-can-swim.mp3', lento: true }], 'en-US')
    expect(AudioFalso.ultimo.playbackRate).toBeLessThan(1)
    expect(AudioFalso.ultimo.preservesPitch).toBe(true)
  })

  it('el Modo Conejo sube la velocidad sin cambiar el tono', () => {
    crearReproductor().reproducir([{ texto: 'I can swim.', idioma: 'en', archivo: 'audio/ingles/en/i-can-swim.mp3', rapido: true }], 'en-US')
    expect(AudioFalso.ultimo.playbackRate).toBeGreaterThan(1)
    expect(AudioFalso.ultimo.preservesPitch).toBe(true)
  })

  it('una reproducción nueva corta la anterior: lo viejo no sigue sonando', () => {
    const r = crearReproductor()
    r.reproducir(
      [
        { texto: 'Uno', idioma: 'es', archivo: 'audio/uno.mp3' },
        { texto: 'Dos', idioma: 'es' },
      ],
      'en-US',
    )
    const viejoTermina = AudioFalso.ultimo.onended!
    r.reproducir([{ texto: 'Tres', idioma: 'es', archivo: 'audio/tres.mp3' }], 'en-US')
    viejoTermina()
    expect(dichos).toEqual([])
    expect(AudioFalso.ultimo.src).toMatch(/tres\.mp3$/)
  })

  it('avisa una sola vez cuando termina, y también cuando otra reproducción lo corta', () => {
    const r = crearReproductor()
    const primero = vi.fn()
    const segundo = vi.fn()
    r.reproducir([{ texto: 'Hi', idioma: 'en', archivo: 'audio/katy/en/hola.mp3' }], 'en-US', primero)
    expect(primero).not.toHaveBeenCalled()
    r.reproducir([{ texto: 'Bye', idioma: 'en', archivo: 'audio/katy/en/chau.mp3' }], 'en-US', segundo)
    expect(primero).toHaveBeenCalledTimes(1)
    expect(segundo).not.toHaveBeenCalled()
    AudioFalso.ultimo.onended!()
    expect(segundo).toHaveBeenCalledTimes(1)
    r.parar()
    expect(primero).toHaveBeenCalledTimes(1)
    expect(segundo).toHaveBeenCalledTimes(1)
  })
})

describe('elegirVoz', () => {
  const voz = (name: string, lang: string) => ({ name, lang }) as SpeechSynthesisVoice
  // Las voces de Windows con Chrome, en el orden en que aparecen.
  const windows = [
    voz('Microsoft David - English (United States)', 'en-US'),
    voz('Microsoft Mark - English (United States)', 'en-US'),
    voz('Microsoft Zira - English (United States)', 'en-US'),
    voz('Microsoft Raul - Spanish (Mexico)', 'es-MX'),
    voz('Microsoft Sabina - Spanish (Mexico)', 'es-MX'),
    voz('Google UK English Male', 'en-GB'),
  ]

  it('en castellano prefiere la voz de mujer aunque la de hombre aparezca primero', () => {
    expect(elegirVoz(windows, 'es', 'en-US')?.name).toMatch(/Sabina/)
  })

  it('en inglés también; con acento británico, una de mujer antes que el británico de hombre', () => {
    expect(elegirVoz(windows, 'en', 'en-US')?.name).toMatch(/Zira/)
    expect(elegirVoz(windows, 'en', 'en-GB')?.name).toMatch(/Zira/)
    expect(elegirVoz([...windows, voz('Google UK English Female', 'en-GB')], 'en', 'en-GB')?.name).toBe('Google UK English Female')
  })

  it('si solo hay voces de hombre, usa una igual; si no hay del idioma, ninguna', () => {
    expect(elegirVoz([voz('Microsoft Raul - Spanish (Mexico)', 'es-MX')], 'es', 'en-US')?.name).toMatch(/Raul/)
    expect(elegirVoz([voz('Microsoft David', 'en-US')], 'es', 'en-US')).toBeUndefined()
  })
})

describe('paraLaVozEnCastellano', () => {
  it('"usás" y "usá" no se leen como la sigla USA; el resto queda igual', () => {
    expect(paraLaVozEnCastellano('Cuando hay UNA cosa (a, an, one), usás there is.')).toBe('Cuando hay UNA cosa (a, an, one), uzás there is.')
    expect(paraLaVozEnCastellano('Usá there are.')).toBe('Uzá there are.')
    expect(paraLaVozEnCastellano('Se usa para lo que pasa siempre. Causás, usamos, músas.')).toBe(
      'Se usa para lo que pasa siempre. Causás, usamos, músas.',
    )
  })
})
