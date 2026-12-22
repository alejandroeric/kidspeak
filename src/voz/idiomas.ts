import { CUENTOS, EJERCICIOS, TEMAS, TRABALENGUAS_LISTA, type TemaDeUnidad } from '@/contenido'
import { MAPA } from '../../supabase/functions/_shared/curriculo/index.ts'
import audiosIngles from './audios-ingles.json'
import { clipExplicacion, clipIngles, type Clip } from './catalogo'

// Separa una explicación en castellano de las palabras en inglés que tiene adentro ("Con he, she o it
// el verbo…"), para que cada parte suene con la voz de su idioma. Lo decide el código, sin IA: sabe qué
// palabras son inglesas por los textos en inglés de la app y del tema. Ante la duda, castellano.

export type Tramo = { idioma: 'es' | 'en'; texto: string }

/** Siempre inglés en una explicación, aunque alguna exista en castellano ("he", "has"). */
const DE_GRAMATICA = new Set(
  `he she it we they you am is are was were be been being isn't aren't wasn't weren't do does did don't doesn't didn't have has had
  haven't hasn't hadn't got can can't cannot could couldn't will won't would wouldn't should shouldn't must mustn't may might the an and or but
  not to in on at of for from with under behind next into there here this that these those my your his her its our their him them what where
  when who which why how much many some any more most than yes always usually often sometimes never every going like want let's i'm you're
  hate good well he's she's it's we're they're i've you've we've they've i'll he'll she'll it'll they'll`.split(/\s+/),
)

/** Palabras cortas del castellano que también son inglesas: solo cuentan como inglés bien rodeadas de inglés. */
const MUY_CASTELLANAS = new Set(['a', 'no', 'me', 'son', 'come', 'once', 'sin', 'es', 'van', 'red', 'pan', 'dice', 'use', 'sale', 'final', 'sea'])

const PALABRA = /[\p{L}\p{N}]+(?:['’]\p{L}+)*(?:-\p{L}+)*/gu
const normal = (p: string) => p.toLowerCase().replace(/’/g, "'")
const palabras = (texto: string) => (texto.match(PALABRA) ?? []).map(normal)

type Lexico = { en: Set<string>; es: Set<string>; pares: Set<string> }

function armarLexico(ingles: readonly string[], castellano: readonly string[]): Lexico {
  const lexico: Lexico = { en: new Set(), es: new Set(), pares: new Set() }
  for (const texto of ingles) {
    // Los pares solo dentro de la misma frase, sin signos en el medio.
    for (const frase of texto.split(/[^\p{L}\p{N}'’ -]+/u)) {
      const lista = palabras(frase)
      lista.forEach((p, i) => {
        lexico.en.add(p)
        if (i > 0) lexico.pares.add(`${lista[i - 1]} ${p}`)
      })
    }
  }
  for (const texto of castellano) for (const p of palabras(texto)) lexico.es.add(p)
  return lexico
}

const ejemplosDe = (t: TemaDeUnidad) => t.partes.flatMap((p) => p.ejemplos)
const inglesDe = (t: TemaDeUnidad) => [
  t.titulo,
  ...t.vocabulario,
  ...ejemplosDe(t).map((e) => e.en),
  ...t.excepciones.map((e) => e.en),
  ...t.erroresTipicos.flatMap((e) => [e.mal, e.bien]),
]
// Las traducciones de las excepciones no: suelen tener inglés adentro ("one sheep, two sheep").
const castellanoDe = (t: TemaDeUnidad) => ejemplosDe(t).map((e) => e.es)

let base: Lexico | undefined
const lexicoBase = () =>
  (base ??= armarLexico(
    [
      ...MAPA.map((m) => m.titulo),
      ...TEMAS.flatMap(inglesDe),
      ...CUENTOS.flatMap((c) => c.oraciones.map((o) => o.en)),
      ...TRABALENGUAS_LISTA.map((t) => t.texto),
      // Las frases de "Practicá cómo suena" no: traen nombres propios (Pip, Bruno) que en castellano se leen en castellano.
      ...Object.values(audiosIngles).flatMap((a) => (a.momento === 'para-decir' ? [] : [a.en])),
    ],
    [
      ...TEMAS.flatMap(castellanoDe),
      ...CUENTOS.flatMap((c) => c.oraciones.map((o) => o.es)),
      ...EJERCICIOS.map((e) => e.traduccion),
      ...TRABALENGUAS_LISTA.map((t) => t.traduccion),
    ],
  ))

const deTemas = new WeakMap<TemaDeUnidad, Lexico>()
function lexicoDeTema(tema: TemaDeUnidad): Lexico {
  const guardado = deTemas.get(tema)
  if (guardado) return guardado
  const lexico = armarLexico(inglesDe(tema), castellanoDe(tema))
  deTemas.set(tema, lexico)
  return lexico
}

/** "brushes" → "brush": las formas de un verbo o un plural que no están escritas tal cual en el tema. */
const raices = (p: string) =>
  p.length < 5
    ? []
    : [p.replace(/s$/, ''), p.replace(/es$/, ''), p.replace(/ies$/, 'y'), p.replace(/ing$/, ''), p.replace(/ed$/, ''), p.replace(/ly$/, '')].filter(
        (r) => r !== p,
      )

/**
 * Para mostrar una explicación: el texto tal cual, cortado en pedazos, y si cada uno está en inglés.
 * Las palabras inglesas seguidas (con lo que haya entre ellas) quedan en un mismo pedazo.
 */
export function marcarIngles(texto: string, tema?: TemaDeUnidad): { texto: string; ingles: boolean }[] {
  const { fichas, idioma } = clasificar(texto, tema)
  const pedazos: { texto: string; ingles: boolean }[] = []
  let desde = 0
  fichas.forEach((f, i) => {
    if (idioma[i] !== 'en' || idioma[i - 1] === 'en') return
    let hasta = i
    while (idioma[hasta + 1] === 'en' && /^[\s,'’-]*$/.test(texto.slice(fichas[hasta].hasta, fichas[hasta + 1].desde))) hasta++
    if (f.desde > desde) pedazos.push({ texto: texto.slice(desde, f.desde), ingles: false })
    pedazos.push({ texto: texto.slice(f.desde, fichas[hasta].hasta), ingles: true })
    desde = fichas[hasta].hasta
  })
  if (desde < texto.length) pedazos.push({ texto: texto.slice(desde), ingles: false })
  return pedazos
}

/** `tema`: suma las palabras de ese tema (el vocabulario de la tarea) a las que la app ya conoce. */
export function separarIdiomas(texto: string, tema?: TemaDeUnidad): Tramo[] {
  const { fichas, idioma, entre } = clasificar(texto, tema)
  const tramos: Tramo[] = []
  fichas.forEach((f, i) => {
    const ultimo = tramos.at(-1)
    const signos = i > 0 ? entre(i - 1) : texto.slice(0, f.desde)
    if (ultimo?.idioma === idioma[i]) ultimo.texto += signosAdentro(signos, ultimo.idioma) + f.texto
    else {
      const cierre = signos.match(/^["”'’)\s]*([.,;:?!…]+)/)?.[1] ?? (/[()+→]/.test(signos) ? ',' : '')
      if (ultimo) ultimo.texto += cierre
      const apertura = idioma[i] === 'es' ? (signos.match(/[¿¡]/)?.[0] ?? '') : ''
      tramos.push({ idioma: idioma[i], texto: apertura + f.texto })
    }
  })
  const ultimo = tramos.at(-1)
  if (ultimo) ultimo.texto += entre(fichas.length - 1).match(/[.,;:?!…]+/)?.[0] ?? ''
  return tramos
}

/** El idioma de cada palabra del texto. */
function clasificar(texto: string, tema?: TemaDeUnidad) {
  const lexicos = tema ? [lexicoBase(), lexicoDeTema(tema)] : [lexicoBase()]
  const esta = (donde: keyof Lexico, p: string) => lexicos.some((l) => l[donde].has(p))
  const esInglesa = (p: string) => esta('en', p) || raices(p).some((r) => esta('en', r) && !esta('es', r))

  const fichas = [...texto.matchAll(PALABRA)].map((m) => ({ texto: m[0], p: normal(m[0]), desde: m.index, hasta: m.index + m[0].length }))
  const entre = (i: number) => texto.slice(fichas[i].hasta, fichas[i + 1]?.desde ?? texto.length)

  // Primera pasada: lo seguro. Segunda: lo dudoso, según las palabras pegadas.
  const idioma: ('es' | 'en' | 'duda')[] = fichas.map(({ texto: t, p }) => {
    if (t === 'I' || DE_GRAMATICA.has(p)) return 'en'
    if (p.length === 1 && p !== 'a') return 'es'
    if (!esInglesa(p)) return 'es'
    return MUY_CASTELLANAS.has(p) || esta('es', p) ? 'duda' : 'en'
  })
  fichas.forEach(({ texto: t, p }, i) => {
    if (idioma[i] !== 'duda') return
    const anterior = i > 0 && entre(i - 1) === ' ' ? i - 1 : undefined
    const siguiente = entre(i) === ' ' && i + 1 < fichas.length ? i + 1 : undefined
    const antesEn = anterior !== undefined && idioma[anterior] === 'en'
    const despuesEn = siguiente !== undefined && idioma[siguiente] === 'en'
    const par =
      (antesEn && esta('pares', `${fichas[anterior].p} ${p}`)) ||
      (siguiente !== undefined && idioma[siguiente] !== 'es' && esta('pares', `${p} ${fichas[siguiente].p}`))
    const suelta = !MUY_CASTELLANAS.has(p)
    const esIngles =
      par ||
      (antesEn && despuesEn) ||
      (suelta && antesEn && siguiente === undefined) || // "You like pizza?"
      (suelta && despuesEn && /^\p{Lu}/u.test(t)) || // "Katy gets up"
      (p === 'no' && entre(i) === ', ' && idioma[i + 1] === 'en') // "No, I don't"
    idioma[i] = esIngles ? 'en' : 'es'
  })

  // Entre comillas hay una sola cosa: si la mitad o más es inglés seguro, todo es inglés ("The dogs are nice").
  for (const cita of texto.matchAll(/["“]([^"“”]+)["”]|(?<![\p{L}\p{N}])'([^']{4,})'(?!\p{L})/gu)) {
    const adentro = fichas.flatMap((f, i) => (f.desde > cita.index && f.hasta < cita.index + cita[0].length ? [i] : []))
    if (adentro.length > 1 && adentro.filter((i) => idioma[i] === 'en').length * 2 >= adentro.length) adentro.forEach((i) => (idioma[i] = 'en'))
  }

  return { fichas, idioma: idioma as ('es' | 'en')[], entre }
}

/** En inglés, "am/is/are" o "child → children" se leen con una pausa; en castellano se deja como está. */
const signosAdentro = (signos: string, idioma: 'es' | 'en') => (idioma === 'en' && /[^\s.,;:?!'’-]/.test(signos) ? ', ' : signos)

/** El audio nativo de una palabra o frase inglesa, si está grabado. */
function grabada(texto: string): Clip | undefined {
  const clip = clipIngles(texto.replace(/’/g, "'"))
  return clip.archivo ? clip : undefined
}

/** "he, she" son dos grabaciones. Si falta alguna, todo el tramo va con la voz inglesa de la compu: no se mezclan. */
function clipsEnIngles(texto: string): Clip[] {
  const partes = texto.split(/[.,;:?!…]+(?:\s+|$)/).filter(Boolean)
  const audios = partes.map(grabada)
  return audios.every((c) => c !== undefined) ? audios : [{ texto, idioma: 'en' }]
}

/**
 * Los audios de una explicación de Katy. Si está grabada, la grabación entera; si no (los temas que arma
 * la IA), cada parte con la voz de su idioma, y las palabras inglesas que estén grabadas con la voz nativa.
 */
export function clipsExplicacion(id: string, texto: string, tema?: TemaDeUnidad): Clip[] {
  const entera = clipExplicacion(id, texto)
  if (entera.archivo) return [entera]
  return separarIdiomas(texto, tema).flatMap((t) => (t.idioma === 'es' ? [{ texto: t.texto, idioma: 'es' as const }] : clipsEnIngles(t.texto)))
}
