import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it, vi } from 'vitest'
import { ErrorIA, ProveedorAnthropic, ProveedorFalso, SISTEMA, type ConfigAnthropic } from './proveedor'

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
    const r = await ia.generar({ tipo: 'leer-tarea', imagenesBase64: ['AAAA', 'BBBB'], texto: 'Complete with am, is, are.' })

    const pedido = create.mock.calls[0][0]
    expect(pedido.model).toBe('claude-opus-5-5')
    expect(pedido.max_tokens).toBeLessThanOrEqual(8000)
    expect(pedido.system[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(pedido.messages[0].content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } })
    expect(pedido.messages[0].content[1]).toMatchObject({ type: 'image', source: { data: 'BBBB' } })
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

  it('cada paso del armado usa el modelo inteligente y el reintento le muestra los problemas', async () => {
    const { cliente, create } = clienteFalso()
    await new ProveedorAnthropic({ cliente }).generar({
      tipo: 'armar-tema',
      contexto: '{"tema":"there-is"}',
      correccion: { anterior: '{"tema":{}}', problemas: ['Faltan ejercicios'] },
    })
    const pedido = create.mock.calls[0][0]
    expect(pedido.model).toBe('claude-opus-5-5')
    expect(pedido.system[0].text).toMatch(/NUNCA copies las oraciones/)
    expect(pedido.messages[0].content[0].text).toMatch(/- Faltan ejercicios/)
  })

  it('con el tiempo que queda, la llamada no espera más que eso ni reintenta sola', async () => {
    const { cliente, create } = clienteFalso()
    const ia = new ProveedorAnthropic({ cliente })
    await ia.generar({ tipo: 'armar-ejercicios', contexto: '{}' })
    expect(create.mock.calls[0][1]).toEqual({ timeout: 120_000, maxRetries: 1 })
    await ia.generar({ tipo: 'armar-ejercicios', contexto: '{}' }, { esperaMs: 30_000 })
    expect(create.mock.calls[1][1]).toEqual({ timeout: 30_000, maxRetries: 0 })
  })

  it('si la IA tarda demasiado, el motivo es "tiempo"', async () => {
    const { cliente, create } = clienteFalso()
    create.mockRejectedValue(new Anthropic.APIConnectionTimeoutError())
    await expect(new ProveedorAnthropic({ cliente }).generar({ tipo: 'armar-tema', contexto: '{}' })).rejects.toMatchObject({ motivo: 'tiempo' })
  })

  it.each([
    [400, 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.', 'sin-saldo'],
    [400, 'You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.', 'sin-saldo'],
    [402, 'Payment required', 'sin-saldo'],
    [400, 'messages: at least one message is required', 'otro'],
    [429, 'This request would exceed your rate limit.', 'limite'],
    [529, 'Overloaded', 'otro'],
  ])('un error %i "%s" es "%s"', async (status, message, motivo) => {
    const { cliente, create } = clienteFalso()
    create.mockRejectedValue(Anthropic.APIError.generate(status, { type: 'error', error: { type: 'x', message } }, undefined, new Headers()))
    await expect(new ProveedorAnthropic({ cliente }).generar({ tipo: 'leer-tarea', texto: 'a' })).rejects.toMatchObject({ motivo })
  })

  it('el sistema de leer-tarea lista los temas del mapa, para que no invente', () => {
    expect(SISTEMA['leer-tarea']).toMatch(/- there-is: /)
    expect(SISTEMA['leer-tarea']).toMatch(/NUNCA resuelvas/)
  })

  it('ayuda-nueva usa el modelo rápido', async () => {
    const { cliente, create } = clienteFalso()
    await new ProveedorAnthropic({ cliente }).generar({ tipo: 'ayuda-nueva', contexto: '{}' })
    expect(create.mock.calls[0][0].model).toBe('claude-haiku-5-5')
  })
})

describe('ProveedorFalso', () => {
  it('con una lista de respuestas las devuelve en orden y repite la última', async () => {
    const ia = new ProveedorFalso({ respuestas: { 'armar-tema': ['uno', 'dos'] } })
    const textos = []
    for (let i = 0; i < 3; i++) textos.push((await ia.generar({ tipo: 'armar-tema', contexto: '' })).texto)
    expect(textos).toEqual(['uno', 'dos', 'dos'])
  })
  it('devuelve respuestas fijas en JSON y registra los pedidos', async () => {
    const ia = new ProveedorFalso()
    const r = await ia.generar({ tipo: 'leer-tarea', texto: 'tarea' })
    expect(JSON.parse(r.texto).tema).toBe('to-be')
    expect(ia.pedidos).toHaveLength(1)
  })
  it('puede simular fallas', async () => {
    await expect(
      new ProveedorFalso({ fallarCon: 'limite' }).generar({ tipo: 'gemelos', tema: 'can', nivel: 'preA1', vocabulario: [], cantidad: 1 }),
    ).rejects.toBeInstanceOf(ErrorIA)
  })

  it('cada llamada tiene tiempo máximo y un solo reintento, para no colgarse ni gastar de más', async () => {
    const { cliente, create } = clienteFalso()
    await new ProveedorAnthropic({ cliente }).generar({ tipo: 'ayuda-nueva', contexto: '{}' })
    expect(create.mock.calls[0][1]).toEqual({ timeout: 15_000, maxRetries: 1 })
  })
})
