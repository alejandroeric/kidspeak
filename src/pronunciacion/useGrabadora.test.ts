import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ESPERA_MICROFONO_MS, useGrabadora } from './useGrabadora'

// MediaRecorder y el micrófono de mentira: jsdom no los tiene.
class GrabadorFalso {
  static ultimo: GrabadorFalso
  state: 'inactive' | 'recording' = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable: ((e: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  stream: { getTracks: () => { stop: () => void }[] }
  constructor(stream: { getTracks: () => { stop: () => void }[] }) {
    this.stream = stream
    GrabadorFalso.ultimo = this
  }
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['x']) })
    this.onstop?.()
  }
}

const pista = { stop: vi.fn() }
const pedirMicrofono = vi.fn()

beforeEach(() => {
  vi.stubGlobal('MediaRecorder', GrabadorFalso)
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: pedirMicrofono }, configurable: true })
  pedirMicrofono.mockResolvedValue({ getTracks: () => [pista] })
  URL.createObjectURL = vi.fn(() => 'blob:grabacion')
  URL.revokeObjectURL = vi.fn()
  pista.stop.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

describe('useGrabadora', () => {
  it('graba, para y deja la grabación lista para escucharse; el micrófono se apaga', async () => {
    const { result } = renderHook(() => useGrabadora(4))
    expect(result.current.estado).toBe('lista')
    await act(() => result.current.grabar())
    expect(result.current.estado).toBe('grabando')
    act(() => result.current.parar())
    expect(result.current.estado).toBe('grabada')
    expect(result.current.url).toBe('blob:grabacion')
    expect(pista.stop).toHaveBeenCalled()
  })

  it('corta sola al llegar al máximo de segundos', async () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useGrabadora(4))
    await act(() => result.current.grabar())
    act(() => vi.advanceTimersByTime(4000))
    expect(result.current.estado).toBe('grabada')
    vi.useRealTimers()
  })

  it('al pasar a otra palabra tira lo que estaba grabando y borra la grabación de la memoria', async () => {
    const { result, unmount } = renderHook(() => useGrabadora(4))
    await act(() => result.current.grabar())
    act(() => result.current.parar())
    await act(() => result.current.grabar())
    unmount()
    expect(GrabadorFalso.ultimo.state).toBe('inactive')
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:grabacion')
  })

  it('si el micrófono no contesta, avisa y se puede probar otra vez; si contesta tarde, lo apaga y no graba', async () => {
    vi.useFakeTimers()
    let contestar: (microfono: unknown) => void = () => {}
    pedirMicrofono.mockReturnValueOnce(new Promise((r) => (contestar = r)))
    const { result } = renderHook(() => useGrabadora(4))
    act(() => void result.current.grabar())
    expect(result.current.estado).toBe('pidiendo')
    act(() => vi.advanceTimersByTime(ESPERA_MICROFONO_MS))
    expect(result.current.estado).toBe('no-responde')
    await act(async () => contestar({ getTracks: () => [pista] }))
    expect(pista.stop).toHaveBeenCalled()
    expect(result.current.estado).toBe('no-responde')
    await act(() => result.current.grabar())
    expect(result.current.estado).toBe('grabando')
    vi.useRealTimers()
  })

  it('sin permiso o sin micrófono, pasa al modo con caritas', async () => {
    pedirMicrofono.mockRejectedValue(new DOMException('no', 'NotAllowedError'))
    const { result } = renderHook(() => useGrabadora(4))
    await act(() => result.current.grabar())
    expect(result.current.estado).toBe('sin-microfono')
  })

  it('si el grabador no puede arrancar, no se queda trabada: pasa a las caritas y apaga el micrófono', async () => {
    vi.stubGlobal(
      'MediaRecorder',
      class {
        constructor() {
          throw new DOMException('no', 'NotSupportedError')
        }
      },
    )
    const { result } = renderHook(() => useGrabadora(4))
    await act(() => result.current.grabar())
    expect(result.current.estado).toBe('sin-microfono')
    expect(pista.stop).toHaveBeenCalled()
  })
})
