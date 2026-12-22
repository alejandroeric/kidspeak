import Anthropic from '@anthropic-ai/sdk'
import { MAPA, NIVEL_CAMBRIDGE, PEDAGOGIA_BASE } from '../curriculo/index.ts'

// Capa de proveedor de IA. Corre SOLO en el servidor (Edge Function): la clave nunca llega al navegador.
// La app usa la IA para esto, nada más:
//   - leer-tarea: leer las fotos o el texto de la tarea y reconocer tema, nivel y vocabulario.
//   - armar-tema, armar-ejercicios, armar-cuento: armar la unidad desde la tarea, en tres pasos (primero la
//     teoría; después, a la vez, los ejercicios y el cuento), así ninguno tarda demasiado.
//   - trabalenguas: trabalenguas cortos de un tema, para decir en voz alta.
//   - ayuda-nueva: una ayuda más para "¿No entendí?" cuando se agotan las preparadas.
//   - gemelos: ejercicios parecidos a los de la tarea, cuando el banco preparado no alcanza.
// Los tests y la CI usan ProveedorFalso: nunca gastan tokens.

/** Para el reintento: lo que devolvió antes y qué le encontró el código. */
export type Correccion = { anterior: string; problemas: string[] }

export type PedidoIA =
  | {
      tipo: 'leer-tarea'
      /** Fotos ya comprimidas en el navegador (JPEG, lado mayor 1600 px). */
      imagenesBase64?: string[]
      /** Texto pegado, o el que acompaña las fotos. Ya sin nombres propios. */
      texto?: string
      correccion?: Correccion
    }
  | {
      tipo: 'armar-tema' | 'armar-ejercicios' | 'armar-cuento' | 'preguntas-cuento' | 'trabalenguas' | 'ayuda-nueva'
      /** Datos del pedido, ya calculados por el código (tema del mapa, nivel, vocabulario...), en JSON. */
      contexto: string
      correccion?: Correccion
    }
  | { tipo: 'gemelos'; tema: string; nivel: string; vocabulario: string[]; cantidad: number }

export type RespuestaIA = {
  /** Texto que devolvió el modelo (JSON a validar por quien lo llama). */
  texto: string
  modelo: string
  tokensEntrada: number
  tokensSalida: number
}

/**
 * tiempo: la llamada (o el armado entero) se pasó del tiempo que tenía.
 * sin-saldo: la cuenta de Anthropic no tiene crédito o llegó a su límite de gasto; lo arregla el adulto.
 */
export type MotivoError = 'rechazo' | 'incompleta' | 'limite' | 'sin-saldo' | 'sin-conexion' | 'tiempo' | 'otro'

/** Los errores en los que la IA no llegó a trabajar: no gastan, así que la carga no cuenta para el tope del día. */
const SIN_GASTO: ReadonlySet<MotivoError> = new Set(['sin-saldo', 'limite', 'sin-conexion', 'otro'])
export const noGasto = (error: unknown): boolean => error instanceof ErrorIA && SIN_GASTO.has(error.motivo)

/** Error de IA con un motivo: quien llama decide qué contenido de respaldo mostrar. */
export class ErrorIA extends Error {
  readonly motivo: MotivoError
  constructor(motivo: MotivoError, mensaje: string) {
    super(mensaje)
    this.motivo = motivo
  }
}

/** esperaMs: tiempo que le queda a esta llamada (si es menor que el suyo). Con él, el SDK no reintenta solo. */
export type OpcionesIA = { esperaMs?: number }

export interface ProveedorIA {
  generar(pedido: PedidoIA, opciones?: OpcionesIA): Promise<RespuestaIA>
}

// ---------- Proveedor real: Anthropic ----------

export type ConfigAnthropic = {
  /** Cliente del SDK. En la Edge Function: new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') }). */
  cliente: Pick<Anthropic, 'beta'>
  /** AI_MODEL_SMART: lee la tarea y arma la unidad. */
  modeloInteligente?: string
  /** AI_MODEL_FAST: ayudas nuevas y gemelos. */
  modeloRapido?: string
}

// Prompts de sistema fijos (no cambian entre pedidos), así se pueden cachear.
/** Lo que comparten los tres pasos del armado de la unidad (teoría, ejercicios y cuento). */
const COMUN = [
  'Armás una parte de una unidad de inglés para una alumna de primaria argentina, sobre el tema de su tarea.',
  `Niveles de Cambridge: preA1 = ${NIVEL_CAMBRIDGE.preA1}, A1 = ${NIVEL_CAMBRIDGE.A1}, A2 = ${NIVEL_CAMBRIDGE.A2} (Young Learners) y B1 = ${NIVEL_CAMBRIDGE.B1} (avanzado: oraciones más largas, vocabulario más amplio y más de una regla por ejercicio).`,
  'La dificultad sigue el nivel del pedido (largo de las oraciones, vocabulario y tiempos verbales), aunque el tema sea de otro nivel.',
  'Explicaciones en castellano rioplatense (vos), claras y para chicos; ejemplos en inglés con su traducción.',
  'Contenido apto para chicos: sin violencia, miedo, romance, marcas ni personajes con derechos de autor.',
  'Personajes: Katy (una gata) y sus amigos animales.',
  'La tarea es el centro de la unidad: todo trata de la situación de la tarea (situacionDeLaTarea: si es la rutina diaria,',
  '  todo habla de rutinas) y usa su vocabulario (vocabularioDeLaTarea). Los ejemplosModelo del tema son solo una guía de',
  '  estilo: no los copies.',
  'NUNCA copies las oraciones de los ejercicios de la tarea: la alumna los resuelve sola. Inventá otras parecidas.',
]

/** Largo de las oraciones de los ejercicios en cada dificultad (fácil, medio y desafío). */
const PALABRAS_POR_DIFICULTAD = {
  preA1: ['3 a 5', '4 a 6', '6 a 8'],
  A1: ['4 a 6', '6 a 8', '8 a 10'],
  A2: ['5 a 7', '7 a 9', '9 a 12'],
  B1: ['6 a 8', '8 a 11', '11 a 14'],
}

export const SISTEMA: Record<PedidoIA['tipo'], string> = {
  'leer-tarea': [
    'Sos un asistente que ayuda a una alumna de primaria argentina a estudiar inglés.',
    'Recibís una o varias fotos, o el texto, de su tarea de inglés. Tu trabajo es reconocer qué tema practica',
    'y qué vocabulario en inglés aparece.',
    'El tema tiene que ser UNO de este mapa (id: título, nivel). Elegí el que más se practica en la tarea:',
    ...MAPA.map((t) => `- ${t.id}: ${t.titulo}, ${t.nivel}`),
    'Si no es una tarea de inglés o no coincide con ningún tema, usá "otro".',
    'NUNCA resuelvas los ejercicios ni escribas respuestas: la alumna los hace sola después.',
    'No escribas nombres de personas: si aparece uno, cambialo por "Mia".',
    'Respondé solo con un objeto JSON, sin texto alrededor, con estas claves:',
    '- tema: id del mapa, u "otro".',
    '- vocabulario: palabras en inglés de la tarea (máximo 30).',
    '- consignas: las consignas, en castellano (máximo 10).',
    '- oraciones: las oraciones de los ejercicios tal como están, con los huecos sin completar (máximo 20).',
    '- textoExtraido: el texto de la tarea, sin respuestas y sin nombres (máximo 3000 caracteres).',
    '- situacion: de qué trata la tarea, en castellano y en pocas palabras (por ejemplo "la rutina diaria", "los animales de la granja").',
  ].join('\n'),
  'armar-tema': [
    ...COMUN,
    '',
    'Principios de enseñanza que seguís:',
    ...PEDAGOGIA_BASE.principios.map((p) => `- ${p.principio}`),
    'Escalera de ayudas para "¿No entendí?" (las estrategias siguen este orden):',
    ...PEDAGOGIA_BASE.escalera.map((e) => `${e.orden}. ${e.nombre}: ${e.queHace}`),
    '',
    'En este paso armás la TEORÍA del tema (los ejercicios y el cuento se arman después, a partir de ella).',
    'Tiene que ser completa: todo lo que hay que saber del tema en ese nivel, aunque la tarea traiga poca teoría.',
    'Respondé solo con un objeto JSON, sin texto alrededor: { "tema": {...}, "estrategias": [...] }.',
    'tema: id (el del pedido), titulo (en inglés), nombreEs, nivel (el del pedido), prerrequisitos (ids del pedido),',
    '  regla: la idea central en una o dos frases para chicos.',
    '  analogia ("Pensalo así"): una comparación con algo de la vida diaria de una chica de primaria que explique la regla y',
    '    cómo se aplica, sin palabras difíciles, y que termine mostrándola en un ejemplo en inglés. De 2 a 3 oraciones.',
    '  partes: de 2 a 5, en el orden en que se aprende (por ejemplo: afirmativa, negativa, preguntas, respuestas cortas).',
    '    Cada una: id (minúsculas-con-guiones), titulo, explicacion y ejemplos. La explicacion dice CUÁNDO se usa, CÓMO se forma',
    '    y TODAS las reglas de esa parte, cada una con su ejemplo (por ejemplo, en Present Simple: -s en general; -es después de',
    '    s, sh, ch, x, o: watches; -ies cuando termina en consonante + y: studies; have pasa a has). De 2 a 5 oraciones cortas.',
    '    ejemplos: de 4 a 6 por parte, { en, es, clave: palabras que aparecen tal cual en "en" }, sobre la situación de la tarea.',
    '  excepciones ([{ en, es }], puede ser vacía), erroresTipicos (de 3 a 5 { mal, bien, porque }), trampaDelEspanol',
    '  (en qué se confunde una chica que habla castellano) y vocabulario (al menos 6 palabras en inglés, de la tarea).',
    'estrategias: de 3 a 6 { id, tema, tipo: analogia | paso-a-paso | comparar-espanol | bloques-color | ejemplo-cotidiano, texto,',
    '  ejemplo?: { en, es, clave } }.',
  ].join('\n'),
  'armar-ejercicios': [
    ...COMUN,
    'PISTAS: son lo más importante. Las lee una nena de primaria que se equivocó y tiene que entenderlas sola. Van en dos escalones:',
    '  - pista (aparece en el primer error): adónde mirar. Señalá la palabra de la oración que decide la respuesta y decí qué',
    '    significa. NUNCA digas la respuesta (ni la palabra del hueco ni la oración armada).',
    '  - pistaEjemplo (aparece en el segundo error): { en, es, nota }. en: OTRA oración del mismo tipo, ya resuelta, que use',
    '    la misma regla (puede tener la palabra de la respuesta, pero nunca puede ser la oración del ejercicio). es: su',
    '    traducción. nota: una o dos frases que unen el ejemplo con el ejercicio ("En tu oración pasa lo mismo con...").',
    '  Reglas para pista y nota: frases cortas, una idea cada una; nada de palabras de gramática (to be, sujeto, auxiliar,',
    '  pronombre, conjugar, tercera persona); cada palabra en inglés con su significado al lado la primera vez: we (nosotros);',
    '  no mezcles idiomas en la misma frase ("We son varios" no se entiende); nunca termines en "..." ni dejes la regla a medias.',
    '  Ejemplo bueno, para "We ___ in the garden.":',
    '    pista: "Mirá la primera palabra: we quiere decir nosotros. Son varias personas."',
    '    pistaEjemplo: { en: "They are happy.", es: "Ellos están contentos.", nota: "Con varias personas se usa la misma palabra que en este ejemplo." }',
    '  Ejemplo bueno, para ordenar "There are two dogs in the park":',
    '    pista: "En inglés, hay se dice con dos palabras que van juntas al principio: there y otra más. Buscalas."',
    '    pistaEjemplo: { en: "There are three cats in the garden.", es: "Hay tres gatos en el jardín.", nota: "Primero hay, después qué cosas y al final dónde." }',
    '  Ejemplos malos: "We son varios. Con varios, to be es..." y "Primero va \\"hay\\" (dos palabras), después qué cosas hay y al final dónde."',
    '',
    'DIFICULTAD: los ejercicios suben en tres escalones, siempre dentro del nivel del pedido:',
    '  - 1 (fácil): oraciones cortas, una sola regla (la más básica de la teoría) y palabras de la tarea.',
    '  - 2 (medio): negativas, preguntas u otras partes de la teoría, con oraciones un poco más largas.',
    '  - 3 (desafío): oraciones más largas (con cuándo, dónde, con quién o dos ideas unidas) que mezclan lo aprendido;',
    '    en "completar", las opciones equivocadas son más parecidas a la correcta.',
    `  Palabras por oración en cada escalón, según el nivel: ${Object.entries(PALABRAS_POR_DIFICULTAD)
      .map(([nivel, [a, b, c]]) => `${nivel}: ${a}, ${b} y ${c}`)
      .join('; ')}. Contá las palabras.`,
    '',
    'En este paso armás los EJERCICIOS a partir de la teoría que ya está armada (teoria): uno por cada cosa que explica,',
    '  repartidos entre todas sus partes.',
    'Respondé solo con un objeto JSON, sin texto alrededor: { "ejercicios": [...] }.',
    'ejercicios: 18, seis de cada tipo: dos de cada dificultad. Todos con id (minúsculas-con-guiones, distintos), tema (el id), parte (id de una parte',
    '  de la teoría), nivel (el del tema o menor), tipo, dificultad (1, 2 o 3), pista, pistaEjemplo y traduccion (en castellano). Según el tipo:',
    '  - completar: oracion con un solo ___, respuestas (lista) y opciones: EXACTAMENTE 4, una de ellas respuesta; las otras 3',
    '    son errores que una chica cometería de verdad (otra forma del mismo verbo, otro auxiliar, la regla mal aplicada).',
    '  - ordenar: bloques (3 a 7, en el orden correcto, cada uno { texto, funcion: sujeto | auxiliar | verbo | complemento }), cierre ("." o "?").',
    '  - encontrar-error: palabras (sin el signo final), cierre, indiceError (posición de la palabra mal), correccion (la palabra bien).',
  ].join('\n'),
  'armar-cuento': [
    ...COMUN,
    '',
    'En este paso armás el CUENTO, a partir de la teoría que ya está armada (teoria).',
    'Respondé solo con un objeto JSON, sin texto alrededor: { "cuento": {...} }.',
    'cuento: un cuento corto con Katy o sus amigos que pase en la situación de la tarea y use el tema varias veces,',
    '  con oraciones nuevas (nunca las de la tarea).',
    '  titulo (en inglés), tituloEs, oraciones (de 6 a 14 { en, es }, cortas y del nivel del pedido), palabrasClave (al menos 2: formas',
    '  del tema que aparecen en el cuento), glosario (TODAS las palabras del cuento, una vez cada una, en minúsculas y sin signos,',
    '  como aparecen: "can\'t", "katy\'s"; { en, es } con su significado en ese cuento) y preguntas: exactamente 5, primero 3',
    '  { tipo: "opciones", pregunta, preguntaEs, opciones (3 distintas y cortas), correcta (0 a 2), oracion } y después 2',
    '  { tipo: "vf", afirmacion, afirmacionEs, verdadera, oracion }. oracion es el número (desde 0) de la oración del cuento que',
    '  tiene la respuesta, y la respuesta correcta usa palabras de esa oración. Una sola opción correcta; las otras, claramente falsas.',
  ].join('\n'),
  'preguntas-cuento': [
    ...COMUN,
    '',
    'En este paso escribís PREGUNTAS NUEVAS de comprensión para un cuento que la alumna ya leyó (cuento, con sus oraciones numeradas).',
    'Respondé solo con un objeto JSON, sin texto alrededor: { "preguntas": [...] }.',
    'preguntas: 15 en total, sin repetir ni reformular las que ya existen (preguntasQueYaExisten) ni repetirse entre sí:',
    '  - 9 { tipo: "opciones", pregunta, preguntaEs, opciones (3 distintas y cortas), correcta (0 a 2), oracion }',
    '  - 6 { tipo: "vf", afirmacion, afirmacionEs, verdadera, oracion }: 3 verdaderas y 3 falsas.',
    '  Las preguntas van en inglés, cortas y del nivel del pedido; preguntaEs y afirmacionEs son su traducción.',
    '  oracion es el número de la oración del cuento que tiene la respuesta, y la opción correcta usa palabras de esa oración.',
    '  Preguntá solo por lo que el cuento dice: nada que haya que suponer. Una sola opción correcta; las otras, claramente falsas',
    '  según el cuento. Variá el lugar de la correcta y repartí las preguntas entre todas las oraciones.',
  ].join('\n'),
  trabalenguas: [
    'Escribís trabalenguas cortos en inglés para que una alumna de primaria argentina practique la pronunciación de un tema.',
    'Contenido apto para chicos: sin violencia, miedo, romance, marcas ni personajes con derechos de autor. Podés usar a Katy (una gata) y animales.',
    'Respondé solo con un objeto JSON, sin texto alrededor: { "trabalenguas": [{ "texto", "traduccion", "sonido" }] }.',
    'Escribí la cantidad pedida (cantidad). Cada uno:',
    '  - texto: UNA oración en inglés correcta y con sentido, aunque sea graciosa, de 5 a 9 palabras y 60 letras como mucho, con palabras',
    '    simples del nivel del pedido. Usa la gramática del tema y, si se puede, su vocabulario.',
    '  - repite un sonido en 3 palabras distintas o más. sonido es el id de ese sonido, de la lista sonidos. Empezá por los de sonidosDelTema',
    '    y después variá: 3 trabalenguas por sonido como mucho.',
    '  - Es fácil de escuchar: sin nombres raros ni palabras inventadas.',
    '  - traduccion: en castellano rioplatense, natural.',
    'No repitas los que ya existen (yaExisten) ni los hagas parecidos entre sí.',
  ].join('\n'),
  'ayuda-nueva': [
    'Sos Katy, una gata que ayuda a una alumna de primaria argentina con un ejercicio de inglés.',
    'Ya le diste algunas ayudas y no alcanzaron. Dale UNA ayuda nueva, distinta de las anteriores, en castellano rioplatense (vos),',
    'corta (máximo 2 oraciones) y concreta. NUNCA digas la respuesta ni la oración armada: que la descubra ella.',
    'Podés sumar un ejemplo parecido (no el mismo ejercicio) en inglés con su traducción.',
    'Respondé solo con un objeto JSON: { "texto": "...", "ejemplo"?: { "en": "...", "es": "...", "clave": ["..."] } }.',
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
// Sin streaming, el SDK no acepta más de ~21.000: cada paso del armado queda debajo.
const MAX_TOKENS: Record<PedidoIA['tipo'], number> = {
  'leer-tarea': 8000,
  'armar-tema': 14000,
  'armar-ejercicios': 16000,
  'armar-cuento': 10000,
  'preguntas-cuento': 8000,
  trabalenguas: 6000,
  'ayuda-nueva': 2000,
  gemelos: 6000,
}
// Tiempo máximo por llamada (y un solo reintento del SDK): si la IA se cuelga, se corta y no gasta de más.
// Cada pedido a la función tiene ~150 s (el armado va en dos pedidos); igual manda el reloj del armado.
export const ESPERA_MS: Record<PedidoIA['tipo'], number> = {
  'leer-tarea': 45_000,
  // La teoría va en la primera tanda después de leer; ejercicios y cuento tienen la segunda para ellos.
  'armar-tema': 110_000,
  'armar-ejercicios': 120_000,
  'armar-cuento': 120_000,
  'preguntas-cuento': 110_000,
  trabalenguas: 60_000,
  'ayuda-nueva': 15_000,
  gemelos: 30_000,
}
const REINTENTOS = 1
const ESFUERZO: Record<PedidoIA['tipo'], 'low' | 'medium'> = {
  'leer-tarea': 'medium',
  'armar-tema': 'medium',
  'armar-ejercicios': 'medium',
  'armar-cuento': 'medium',
  'preguntas-cuento': 'medium',
  trabalenguas: 'low',
  'ayuda-nueva': 'low',
  gemelos: 'low',
}

export class ProveedorAnthropic implements ProveedorIA {
  private readonly cliente: ConfigAnthropic['cliente']
  private readonly modelos: Record<PedidoIA['tipo'], string>

  constructor(config: ConfigAnthropic) {
    this.cliente = config.cliente
    const inteligente = config.modeloInteligente || 'claude-opus-5-5'
    const rapido = config.modeloRapido || 'claude-haiku-5-5'
    this.modelos = {
      'leer-tarea': inteligente,
      'armar-tema': inteligente,
      'armar-ejercicios': inteligente,
      'armar-cuento': inteligente,
      'preguntas-cuento': inteligente,
      trabalenguas: inteligente,
      'ayuda-nueva': rapido,
      gemelos: rapido,
    }
  }

  async generar(pedido: PedidoIA, opciones: OpcionesIA = {}): Promise<RespuestaIA> {
    const modelo = this.modelos[pedido.tipo]
    const espera = Math.min(ESPERA_MS[pedido.tipo], opciones.esperaMs ?? Infinity)
    const inicio = Date.now()
    // Si el modelo principal rechaza por seguridad, la API reintenta sola con otro (Haiku no lo admite).
    const conRespaldo = !modelo.startsWith('claude-haiku')

    let respuesta: Anthropic.Beta.Messages.BetaMessage
    try {
      respuesta = await this.cliente.beta.messages.create(
        {
          model: modelo,
          max_tokens: MAX_TOKENS[pedido.tipo],
          output_config: { effort: ESFUERZO[pedido.tipo] },
          system: [{ type: 'text', text: SISTEMA[pedido.tipo], cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: contenidoDe(pedido) }],
          ...(conRespaldo ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        },
        { timeout: espera, maxRetries: opciones.esperaMs === undefined ? REINTENTOS : 0 },
      )
    } catch (error) {
      const traducido = traducirError(error)
      // En los registros de la función: qué paso falló y por qué (sin el texto de la tarea ni claves).
      console.error(
        JSON.stringify({
          ia: pedido.tipo,
          modelo,
          segundos: segundos(inicio),
          motivo: traducido.motivo,
          ...(error instanceof Anthropic.APIError && { status: error.status, detalle: String(error.message).slice(0, 300) }),
        }),
      )
      throw traducido
    }
    // En los registros: cuánto tardó y escribió cada paso, para ajustar los tiempos.
    console.log(
      JSON.stringify({
        ia: pedido.tipo,
        modelo: respuesta.model,
        segundos: segundos(inicio),
        entrada: respuesta.usage.input_tokens,
        salida: respuesta.usage.output_tokens,
        fin: respuesta.stop_reason,
      }),
    )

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

function textoDeCorreccion(c: Correccion | undefined): string {
  if (!c) return ''
  return `\n\nTu respuesta anterior fue:\n${c.anterior}\n\nEl control encontró estos problemas. Devolvé el JSON completo corregido:\n${c.problemas.map((p) => `- ${p}`).join('\n')}`
}

function contenidoDe(pedido: PedidoIA): Anthropic.Beta.Messages.BetaContentBlockParam[] {
  if ('contexto' in pedido) return [{ type: 'text', text: pedido.contexto + textoDeCorreccion(pedido.correccion) }]
  if (pedido.tipo === 'gemelos') {
    return [
      {
        type: 'text',
        text: `Tema: ${pedido.tema}. Nivel: ${pedido.nivel}. Vocabulario: ${pedido.vocabulario.join(', ')}. Cantidad: ${pedido.cantidad}.`,
      },
    ]
  }
  const bloques: Anthropic.Beta.Messages.BetaContentBlockParam[] = (pedido.imagenesBase64 ?? []).map((data) => ({
    type: 'image',
    source: { type: 'base64', media_type: 'image/jpeg', data },
  }))
  bloques.push({ type: 'text', text: (pedido.texto?.trim() || 'Estas son las fotos de la tarea.') + textoDeCorreccion(pedido.correccion) })
  return bloques
}

/** Llega como 402, o como 400 con "Your credit balance is too low…" o "…your specified API usage limits…". */
const esFaltaDeSaldo = (e: InstanceType<typeof Anthropic.APIError>) =>
  e.status === 402 || /credit balance|billing_error|specified (workspace )?API usage limits/i.test(e.message)

const segundos = (inicio: number) => Math.round((Date.now() - inicio) / 100) / 10

function traducirError(error: unknown): ErrorIA {
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new ErrorIA('tiempo', 'La IA tardó demasiado.')
  if (error instanceof Anthropic.APIError && esFaltaDeSaldo(error)) return new ErrorIA('sin-saldo', 'La cuenta de la IA no tiene saldo.')
  if (error instanceof Anthropic.RateLimitError) return new ErrorIA('limite', 'Demasiados pedidos seguidos.')
  if (error instanceof Anthropic.APIConnectionError) return new ErrorIA('sin-conexion', 'No se pudo conectar con la IA.')
  if (error instanceof Anthropic.APIError) return new ErrorIA('otro', `Error de la IA (${error.status}).`)
  return new ErrorIA('otro', 'Error inesperado de la IA.')
}

// ---------- Proveedor falso: tests y CI ----------

const RESPUESTAS_FIJAS: Record<PedidoIA['tipo'], string> = {
  'leer-tarea': JSON.stringify({
    tema: 'to-be',
    vocabulario: ['happy', 'tall', 'friend'],
    consignas: ['Completá con am, is o are.'],
    oraciones: ['My friend ___ tall.'],
    textoExtraido: 'Complete with am, is or are. My friend ___ tall.',
  }),
  // Los tests que las necesitan le pasan las partes de una unidad (ver unidad/deprueba.ts).
  'armar-tema': '{}',
  'armar-ejercicios': '{}',
  'armar-cuento': '{}',
  'preguntas-cuento': '{}',
  trabalenguas: '{}',
  'ayuda-nueva': JSON.stringify({ texto: 'Fijate quién hace la acción y pensá cómo cambia el verbo.' }),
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

/**
 * Respuestas fijas, sin red. Guarda los pedidos para que los tests puedan revisarlos.
 * Una respuesta puede ser una lista: se devuelven en orden (la última se repite), para probar reintentos.
 */
export class ProveedorFalso implements ProveedorIA {
  readonly pedidos: PedidoIA[] = []
  private readonly respuestas: Record<PedidoIA['tipo'], string | string[]>
  private readonly vueltas: Partial<Record<PedidoIA['tipo'], number>> = {}
  private readonly fallarCon?: MotivoError

  constructor(opciones: { respuestas?: Partial<Record<PedidoIA['tipo'], string | string[]>>; fallarCon?: MotivoError } = {}) {
    this.respuestas = { ...RESPUESTAS_FIJAS, ...opciones.respuestas }
    this.fallarCon = opciones.fallarCon
  }

  async generar(pedido: PedidoIA): Promise<RespuestaIA> {
    this.pedidos.push(pedido)
    if (this.fallarCon) throw new ErrorIA(this.fallarCon, 'Falla simulada.')
    const vuelta = this.vueltas[pedido.tipo] ?? 0
    this.vueltas[pedido.tipo] = vuelta + 1
    const r = this.respuestas[pedido.tipo]
    const texto = Array.isArray(r) ? r[Math.min(vuelta, r.length - 1)] : r
    return { texto, modelo: 'falso', tokensEntrada: 0, tokensSalida: 0 }
  }
}
