import { afterEach, describe, expect, it, vi } from 'vitest'
import { bajarIngles, disponibilidad, escuchar } from './reconocedor'

type Evento = { results: unknown } | { error: string }

class ReconocedorFalso {
  static ultimo: ReconocedorFalso
  static estado = 'available'
  static available = vi.fn(async () => ReconocedorFalso.estado)
  static install = vi.fn(async () => true)
  lang = ''
  processLocally = false
  interimResults = true
  continuous = false
  maxAlternatives = 1
  onresult: ((e: Evento) => void) | null = null
  onerror: ((e: Evento) => void) | null = null
  onend: (() => void) | null = null
  constructor() {
    ReconocedorFalso.ultimo = this
  }
  start() {}
  stop() {
    this.onend?.()
  }
  abort() {}
}

const resultado = (...alternativas: [string, number][]) =>
  Object.assign(
    alternativas.map(([transcript, confidence]) => ({ transcript, confidence })),
    { isFinal: true },
  )

afterEach(() => vi.unstubAllGlobals())

describe('reconocedor en la compu', () => {
  it('sin la API nueva (o con la vieja con prefijo) no reconoce: se usan las caritas', async () => {
    vi.stubGlobal('webkitSpeechRecognition', class {})
    expect(await disponibilidad()).toBe('no')
  })

  it('traduce lo que dice el navegador y siempre pide reconocer en la compu', async () => {
    vi.stubGlobal('SpeechRecognition', ReconocedorFalso)
    for (const [del, nuestro] of [
      ['available', 'lista'],
      ['downloadable', 'para-bajar'],
      ['downloading', 'bajando'],
      ['unavailable', 'no'],
    ]) {
      ReconocedorFalso.estado = del
      expect(await disponibilidad()).toBe(nuestro)
    }
    expect(ReconocedorFalso.available).toHaveBeenCalledWith({ langs: ['en-US'], processLocally: true })
    expect(await bajarIngles()).toBe(true)
  })

  it('devuelve las alternativas entendidas, reconociendo solo en la compu', () => {
    vi.stubGlobal('SpeechRecognition', ReconocedorFalso)
    const alTerminar = vi.fn()
    const { parar } = escuchar(4, alTerminar)
    const r = ReconocedorFalso.ultimo
    expect(r.processLocally).toBe(true)
    expect(r.lang).toBe('en-US')
    r.onresult!({ results: [resultado(['this', 0.8], ['dis', 0.1])] })
    parar()
    expect(alTerminar).toHaveBeenCalledWith({
      tipo: 'ok',
      alternativas: [
        { texto: 'this', confianza: 0.8 },
        { texto: 'dis', confianza: 0.1 },
      ],
    })
  })

  it('si no escuchó nada, lo dice; si falla, avisa error', () => {
    vi.stubGlobal('SpeechRecognition', ReconocedorFalso)
    const nada = vi.fn()
    escuchar(4, nada)
    ReconocedorFalso.ultimo.onerror!({ error: 'no-speech' })
    ReconocedorFalso.ultimo.stop()
    expect(nada).toHaveBeenCalledWith({ tipo: 'no-escuche' })
    const falla = vi.fn()
    escuchar(4, falla)
    ReconocedorFalso.ultimo.onerror!({ error: 'service-not-allowed' })
    ReconocedorFalso.ultimo.stop()
    expect(falla).toHaveBeenCalledWith({ tipo: 'error' })
  })
})
