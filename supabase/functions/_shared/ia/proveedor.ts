import Anthropic from '@anthropic-ai/sdk'

// Capa de proveedor de IA. Corre SOLO en el servidor (Edge Function): la clave nunca llega al navegador.
// La app usa la IA para dos cosas, nada más:
//   - leer-tarea: leer la foto o el texto de la tarea y armar la unidad de estudio.
//   - gemelos: ejercicios parecidos a los de la tarea, cuando el banco preparado no alcanza.
// Los tests y la CI usan ProveedorFalso: nunca gastan tokens.

export type PedidoIA =
  | {
      tipo: 'leer-tarea'
      /** Foto ya comprimida en el navegador (JPEG, lado mayor 1600 px). */
      imagenBase64?: string
      /** Texto pegado, o el que acompaña la foto. Ya sin nombres propios. */
      texto?: string
    }
  | { tipo: 'gemelos'; tema: string; nivel: string; vocabulario: string[]; cantidad: number }

export type RespuestaIA = {
  /** Texto que devolvió el modelo (JSON a validar por quien lo llama). */
  texto: string
  modelo: string
  tokensEntrada: number
  tokensSalida: number
}

export type MotivoError = 'rechazo' | 'incompleta' | 'limite' | 'sin-conexion' | 'otro'

/** Error de IA con un motivo: quien llama decide qué contenido de respaldo mostrar. */
export class ErrorIA extends Error {
  readonly motivo: MotivoError
  constructor(motivo: MotivoError, mensaje: string) {
    super(mensaje)
    this.motivo = motivo
  }
}

export interface ProveedorIA {
  generar(pedido: PedidoIA): Promise<RespuestaIA>
}

// ---------- Proveedor real: Anthropic ----------

export type ConfigAnthropic = {
  /** Cliente del SDK. En la Edge Function: new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') }). */
  cliente: Pick<Anthropic, 'beta'>
  /** AI_MODEL_SMART: lee fotos. */
  modeloInteligente?: string
  /** AI_MODEL_FAST: genera gemelos. */
  modeloRapido?: string
}

// Prompts de sistema fijos (no cambian entre pedidos), así se pueden cachear.
export const SISTEMA: Record<PedidoIA['tipo'], string> = {
  'leer-tarea': [
    'Sos un asistente que ayuda a una alumna de primaria argentina a estudiar inglés.',
    'Recibís la foto o el texto de su tarea de inglés. Tu trabajo es identificar qué tema gramatical practica,',
    'el nivel (preA1, A1 o A2 de Cambridge Young Learners) y el vocabulario en inglés que aparece.',
    'Temas posibles: to-be, present-simple, have-got, can, preposiciones, plurales, u otro.',
    'NUNCA resuelvas los ejercicios ni copies las respuestas: la alumna los hace sola después.',
    'No incluyas nombres de personas. Respondé solo con JSON con las claves:',
    'tema, nivel, vocabulario (lista de palabras), consignas (lista de consignas en castellano, sin respuestas).',
  ].join('\n'),
  gemelos: [
    'Generás ejercicios de inglés para una alumna de primaria argentina, parecidos a los de su tarea.',
    'Contenido apto para chicos: sin violencia, miedo, romance ni marcas. Personajes: Katy (una gata) y animales amigos.',
    'Pistas en castellano rioplatense (vos) que orientan sin dar la respuesta.',
    'Tipos: completar (con ___ y 3 opciones), ordenar (bloques con funcion sujeto/auxiliar/verbo/complemento)',
    'y encontrar-error (palabras, indiceError, correccion). Respondé solo con un JSON: { "ejercicios": [...] }.',
  ].join('\n'),
}

// Topes por tipo de pedido. El modelo también piensa dentro de max_tokens, así que no van muy justos.
const MAX_TOKENS: Record<PedidoIA['tipo'], number> = { 'leer-tarea': 8000, gemelos: 6000 }
const ESFUERZO: Record<PedidoIA['tipo'], 'low' | 'medium'> = { 'leer-tarea': 'medium', gemelos: 'low' }

export class ProveedorAnthropic implements ProveedorIA {
  private readonly cliente: ConfigAnthropic['cliente']
  private readonly modelos: Record<PedidoIA['tipo'], string>

  constructor(config: ConfigAnthropic) {
    this.cliente = config.cliente
    this.modelos = {
      'leer-tarea': config.modeloInteligente || 'claude-opus-5-5',
      gemelos: config.modeloRapido || 'claude-haiku-5-5',
    }
  }

  async generar(pedido: PedidoIA): Promise<RespuestaIA> {
    const modelo = this.modelos[pedido.tipo]
    // Si el modelo principal rechaza por seguridad, la API reintenta sola con otro (Haiku no lo admite).
    const conRespaldo = !modelo.startsWith('claude-haiku')

    let respuesta: Anthropic.Beta.Messages.BetaMessage
    try {
      respuesta = await this.cliente.beta.messages.create({
        model: modelo,
        max_tokens: MAX_TOKENS[pedido.tipo],
        output_config: { effort: ESFUERZO[pedido.tipo] },
        system: [{ type: 'text', text: SISTEMA[pedido.tipo], cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: contenidoDe(pedido) }],
        ...(conRespaldo ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      })
    } catch (error) {
      throw traducirError(error)
    }

    if (respuesta.stop_reason === 'refusal') throw new ErrorIA('rechazo', 'El modelo no quiso responder este pedido.')
    if (respuesta.stop_reason === 'max_tokens') throw new ErrorIA('incompleta', 'La respuesta se cortó antes de terminar.')

    const texto = respuesta.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    return {
      texto,
      modelo: respuesta.model,
      tokensEntrada: respuesta.usage.input_tokens,
      tokensSalida: respuesta.usage.output_tokens,
    }
  }
}

function contenidoDe(pedido: PedidoIA): Anthropic.Beta.Messages.BetaContentBlockParam[] {
  if (pedido.tipo === 'gemelos') {
    return [
      {
        type: 'text',
        text: `Tema: ${pedido.tema}. Nivel: ${pedido.nivel}. Vocabulario: ${pedido.vocabulario.join(', ')}. Cantidad: ${pedido.cantidad}.`,
      },
    ]
  }
  const bloques: Anthropic.Beta.Messages.BetaContentBlockParam[] = []
  if (pedido.imagenBase64) bloques.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: pedido.imagenBase64 } })
  bloques.push({ type: 'text', text: pedido.texto?.trim() || 'Esta es la foto de la tarea.' })
  return bloques
}

function traducirError(error: unknown): ErrorIA {
  if (error instanceof Anthropic.RateLimitError) return new ErrorIA('limite', 'Demasiados pedidos seguidos.')
  if (error instanceof Anthropic.APIConnectionError) return new ErrorIA('sin-conexion', 'No se pudo conectar con la IA.')
  if (error instanceof Anthropic.APIError) return new ErrorIA('otro', `Error de la IA (${error.status}).`)
  return new ErrorIA('otro', 'Error inesperado de la IA.')
}

// ---------- Proveedor falso: tests y CI ----------

const RESPUESTAS_FIJAS: Record<PedidoIA['tipo'], string> = {
  'leer-tarea': JSON.stringify({
    tema: 'to-be',
    nivel: 'preA1',
    vocabulario: ['happy', 'tall', 'friend'],
    consignas: ['Completá con am, is o are.'],
  }),
  gemelos: JSON.stringify({
    ejercicios: [
      {
        id: 'gemelo-1',
        tema: 'to-be',
        parte: 'afirmativa',
        nivel: 'preA1',
        tipo: 'completar',
        oracion: 'Katy ___ happy.',
        respuestas: ['is'],
        opciones: ['am', 'is', 'are'],
        pista: 'Katy es she.',
        traduccion: 'Katy está contenta.',
      },
    ],
  }),
}

/** Respuestas fijas, sin red. Guarda los pedidos para que los tests puedan revisarlos. */
export class ProveedorFalso implements ProveedorIA {
  readonly pedidos: PedidoIA[] = []
  private readonly respuestas: Record<PedidoIA['tipo'], string>
  private readonly fallarCon?: MotivoError

  constructor(opciones: { respuestas?: Partial<Record<PedidoIA['tipo'], string>>; fallarCon?: MotivoError } = {}) {
    this.respuestas = { ...RESPUESTAS_FIJAS, ...opciones.respuestas }
    this.fallarCon = opciones.fallarCon
  }

  async generar(pedido: PedidoIA): Promise<RespuestaIA> {
    this.pedidos.push(pedido)
    if (this.fallarCon) throw new ErrorIA(this.fallarCon, 'Falla simulada.')
    return { texto: this.respuestas[pedido.tipo], modelo: 'falso', tokensEntrada: 0, tokensSalida: 0 }
  }
}
