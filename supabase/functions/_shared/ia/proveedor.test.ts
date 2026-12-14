import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it, vi } from 'vitest'
import { ErrorIA, ProveedorAnthropic, ProveedorFalso, type ConfigAnthropic } from './proveedor'

// Sin red: el cliente del SDK se reemplaza por uno falso que solo registra lo que se le pide.
function clienteFalso(respuesta: Partial<Anthropic.Beta.Messages.BetaMessage> = {}) {
  const create = vi.fn().mockResolvedValue({
    model: 'claude-opus-5-5',
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: '{"tema":"to-be"}' }],
    usage: { input_tokens: 100, output_tokens: 20 },
    ...respuesta,
  })
  return { cliente: { beta: { messages: { create } } } as unknown as ConfigAnthropic['cliente'], create }
}

describe('ProveedorAnthropic', () => {
  it('leer-tarea manda la foto, cachea el sistema y usa el modelo inteligente con respaldo', async () => {
    const { cliente, create } = clienteFalso()
    const ia = new ProveedorAnthropic({ cliente, modeloInteligente: 'claude-opus-5-5' })
    const r = await ia.generar({ tipo: 'leer-tarea', imagenBase64: 'AAAA', texto: 'Complete with am, is, are.' })

    const pedido = create.mock.calls[0][0]
    expect(pedido.model).toBe('claude-opus-5-5')
    expect(pedido.max_tokens).toBeLessThanOrEqual(8000)
    expect(pedido.system[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(pedido.messages[0].content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg' } })
    expect(pedido.fallbacks).toBe('default')
    expect(r).toEqual({ texto: '{"tema":"to-be"}', modelo: 'claude-opus-5-5', tokensEntrada: 100, tokensSalida: 20 })
  })

  it('gemelos usa el modelo rápido (por defecto Haiku, sin respaldo)', async () => {
    const { cliente, create } = clienteFalso()
    await new ProveedorAnthropic({ cliente }).generar({ tipo: 'gemelos', tema: 'can', nivel: 'preA1', vocabulario: ['swim'], cantidad: 3 })
    const pedido = create.mock.calls[0][0]
    expect(pedido.model).toBe('claude-haiku-5-5')
    expect(pedido.fallbacks).toBeUndefined()
    expect(pedido.output_config.effort).toBe('low')
  })

  it('un rechazo o una respuesta cortada se convierten en ErrorIA con motivo', async () => {
    const rechazo = new ProveedorAnthropic({ cliente: clienteFalso({ stop_reason: 'refusal' }).cliente })
    await expect(rechazo.generar({ tipo: 'leer-tarea', texto: 'x' })).rejects.toMatchObject({ motivo: 'rechazo' })
    const cortada = new ProveedorAnthropic({ cliente: clienteFalso({ stop_reason: 'max_tokens' }).cliente })
    await expect(cortada.generar({ tipo: 'leer-tarea', texto: 'x' })).rejects.toMatchObject({ motivo: 'incompleta' })
  })

  it('un error de red se traduce a sin-conexion', async () => {
    const { cliente, create } = clienteFalso()
    create.mockRejectedValue(new Anthropic.APIConnectionError({ message: 'sin red' }))
    await expect(new ProveedorAnthropic({ cliente }).generar({ tipo: 'leer-tarea', texto: 'x' })).rejects.toMatchObject({
      motivo: 'sin-conexion',
    })
  })
})

describe('ProveedorFalso', () => {
  it('devuelve respuestas fijas en JSON y registra los pedidos', async () => {
    const ia = new ProveedorFalso()
    const r = await ia.generar({ tipo: 'leer-tarea', texto: 'tarea' })
    expect(JSON.parse(r.texto).tema).toBe('to-be')
    expect(ia.pedidos).toHaveLength(1)
  })
  it('puede simular fallas', async () => {
    await expect(new ProveedorFalso({ fallarCon: 'limite' }).generar({ tipo: 'gemelos', tema: 'can', nivel: 'preA1', vocabulario: [], cantidad: 1 })).rejects.toBeInstanceOf(ErrorIA)
  })
})
