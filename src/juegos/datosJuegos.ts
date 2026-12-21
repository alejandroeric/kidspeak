import { palabrasDe, type EjercicioDeUnidad } from '@/contenido'
import type { Mision } from '@/mision/mision'
import type { Nivel } from './nivelJuegos'

// Los juegos se arman solos con lo que ya trae cada tema (el de la tarea o uno preparado):
// el glosario del cuento (palabra y traducción), el vocabulario y los ejercicios de completar.
// Todo lo decide el código: ningún juego llama a la IA.

/** Un número entre 0 y 1, como Math.random: en los tests se pasa uno fijo. */
export type Azar = () => number

export function mezclar<T>(lista: readonly T[], azar: Azar = Math.random): T[] {
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

// Palabras chiquitas que están en todos los cuentos: no sirven para jugar.
const SIN_JUEGO = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'am',
  'be',
  'it',
  'its',
  'this',
  'that',
  'these',
  'those',
  'and',
  'or',
  'but',
  'to',
  'of',
  'in',
  'on',
  'at',
  'he',
  'she',
  'we',
  'you',
  'they',
  'i',
  'his',
  'her',
  'my',
  'your',
  'our',
  'their',
  'katy',
  'yes',
  'no',
  'not',
  'do',
  'does',
  'too',
  'very',
  'so',
  'with',
  'for',
])

const esPalabraDeJuego = (en: string) => en.length >= 3 && /^[a-z]+$/.test(en) && !SIN_JUEGO.has(en)

/** Las palabras importantes del tema: el vocabulario y las palabras clave del cuento, sin repetir. */
function palabrasDelTema(mision: Mision): string[] {
  const todas = [...mision.tema.vocabulario, ...(mision.cuento?.palabrasClave ?? [])].map((p) => p.trim().toLowerCase())
  return [...new Set(todas)]
}

// ---------- Niveles ----------
// Cada juego tiene 3 niveles y lo difícil lo mide el código: el largo de la palabra o de la oración, y
// cuánto se parecen las opciones entre sí (misma letra al principio o al final, largo parecido).

/** Ordena sin perder el orden previo entre los que pesan igual (el sort de JS es estable). */
const ordenarPor = <T>(lista: readonly T[], peso: (x: T) => number): T[] => [...lista].sort((a, b) => peso(a) - peso(b))

const CORTA = 5

/** Cuánto se parecen dos palabras, de 0 (nada) a 4 (muy parecidas). */
export function parecido(a: string, b: string): number {
  const x = a.toLowerCase()
  const y = b.toLowerCase()
  return (x[0] === y[0] ? 2 : 0) + (x.at(-1) === y.at(-1) ? 1 : 0) + (Math.abs(x.length - y.length) <= 1 ? 1 : 0)
}

/** Las que no son `palabra`: en el nivel 1, las que menos se le parecen; en el 3, las que más; en el 2, al azar. */
function distractores(palabra: string, otras: readonly string[], cuantas: number, nivel: Nivel, azar: Azar): string[] {
  const mezcladas = mezclar(
    otras.filter((o) => o.toLowerCase() !== palabra.toLowerCase()),
    azar,
  )
  const ordenadas =
    nivel === 1 ? ordenarPor(mezcladas, (o) => parecido(palabra, o)) : nivel === 3 ? ordenarPor(mezcladas, (o) => -parecido(palabra, o)) : mezcladas
  return ordenadas.slice(0, cuantas)
}

export type Pareja = { en: string; es: string }
export const PAREJAS_POR_NIVEL: Record<Nivel, number> = { 1: 4, 2: 6, 3: 8 }

/**
 * Las parejas de Memoria: palabras del glosario del cuento con su traducción, sin palabras chiquitas
 * ni traducciones repetidas. Nivel 1: primero las cortas del tema. Nivel 2: primero las del tema.
 * Nivel 3: las más largas, sean del tema o del cuento.
 */
export function parejasDeMemoria(mision: Mision, nivel: Nivel = 2, azar: Azar = Math.random): Pareja[] {
  const glosario = (mision.cuento?.glosario ?? []).filter((g) => esPalabraDeJuego(g.en) && !/[()]/.test(g.es))
  const importantes = new Set(palabrasDelTema(mision))
  const porTema = [
    ...mezclar(
      glosario.filter((g) => importantes.has(g.en)),
      azar,
    ),
    ...mezclar(
      glosario.filter((g) => !importantes.has(g.en)),
      azar,
    ),
  ]
  const ordenadas =
    nivel === 1
      ? ordenarPor(porTema, (g) => (g.en.length <= CORTA ? 0 : 1))
      : nivel === 3
        ? ordenarPor(mezclar(glosario, azar), (g) => -g.en.length)
        : porTema
  const elegidas: Pareja[] = []
  for (const g of ordenadas) {
    if (elegidas.length === PAREJAS_POR_NIVEL[nivel]) break
    if (elegidas.some((e) => e.en === g.en || e.es === g.es)) continue
    elegidas.push({ en: g.en, es: g.es })
  }
  return elegidas
}

export type Carta = { id: string; pareja: string; texto: string; idioma: 'en' | 'es' }

/** Las cartas boca abajo: cada pareja da una en inglés y una en castellano, mezcladas. */
export const cartasDe = (parejas: readonly Pareja[], azar: Azar = Math.random): Carta[] =>
  mezclar(
    parejas.flatMap((p) => [
      { id: `${p.en}-en`, pareja: p.en, texto: p.en, idioma: 'en' as const },
      { id: `${p.en}-es`, pareja: p.en, texto: p.es, idioma: 'es' as const },
    ]),
    azar,
  )

export type Completar = Extract<EjercicioDeUnidad, { tipo: 'completar' }>
/** Una oración con hueco. Sin `pista` es una del cuento: se muestra su traducción como ayuda. */
export type OracionAtrapa = { oracion: string; respuestas: readonly string[]; opciones: readonly string[]; traduccion: string; pista?: string }
export const RONDAS_ATRAPA = 6
const largoDe = (oracion: string) => palabrasDe(oracion).length

/** Las oraciones del cuento con una palabra del tema tapada, con 3 palabras parecidas para confundir. */
function oracionesDelCuento(mision: Mision, azar: Azar): OracionAtrapa[] {
  const delTema = new Set(palabrasDelTema(mision).filter(esPalabraDeJuego))
  const otras = [...new Set([...delTema, ...(mision.cuento?.glosario ?? []).map((g) => g.en).filter(esPalabraDeJuego)])]
  return (mision.cuento?.oraciones ?? []).flatMap((o) => {
    const enLaOracion = palabrasDe(o.en)
    const tapada = enLaOracion.find((p) => delTema.has(p.toLowerCase()))
    if (!tapada) return []
    const mayuscula = tapada[0] !== tapada[0].toLowerCase()
    const comoVa = (p: string) => (mayuscula ? p[0].toUpperCase() + p.slice(1) : p)
    const yaEstan = new Set(enLaOracion.map((p) => p.toLowerCase()))
    const confunden = distractores(
      tapada,
      otras.filter((p) => !yaEstan.has(p)),
      3,
      3,
      azar,
    ).map(comoVa)
    if (confunden.length < 2) return []
    return [{ oracion: o.en.replace(new RegExp(`\\b${tapada}\\b`), '___'), respuestas: [tapada], opciones: [tapada, ...confunden], traduccion: o.es }]
  })
}

/**
 * Las oraciones de "Atrapá la palabra". Nivel 1: las más cortas de la tarea, con 3 opciones bien
 * distintas. Nivel 2: las de la tarea al azar, con sus opciones. Nivel 3: las oraciones más largas del cuento,
 * largas, sin pista; si el cuento trae pocas, se completan con las más largas de la tarea.
 */
export function oracionesParaAtrapar(mision: Mision, nivel: Nivel = 2, azar: Azar = Math.random): OracionAtrapa[] {
  const todos = mision.estaciones.flatMap((e) => e.ejercicios)
  const completar = todos.filter((e): e is Completar => e.tipo === 'completar' && e.tema === mision.tema.id)
  const sinRepetir = mezclar(
    completar.filter((e, i) => completar.findIndex((x) => x.oracion === e.oracion) === i),
    azar,
  )
  if (nivel === 1)
    return ordenarPor(sinRepetir, (e) => largoDe(e.oracion))
      .slice(0, RONDAS_ATRAPA)
      .map((e) => {
        const correcta = e.opciones.find((o) => e.respuestas.includes(o)) ?? e.respuestas[0]
        return { ...e, opciones: [correcta, ...distractores(correcta, e.opciones, 2, 1, azar)] }
      })
  if (nivel === 2) return sinRepetir.slice(0, RONDAS_ATRAPA)
  const delCuento = ordenarPor(mezclar(oracionesDelCuento(mision, azar), azar), (o) => -largoDe(o.oracion)).slice(0, RONDAS_ATRAPA)
  const largas = ordenarPor(sinRepetir, (e) => -largoDe(e.oracion))
  return [...delCuento, ...largas].slice(0, RONDAS_ATRAPA)
}

export type Ronda = { palabra: string; opciones: string[] }
export const RONDAS_ESCUCHA = 8
export const OPCIONES_ESCUCHA: Record<Nivel, number> = { 1: 3, 2: 4, 3: 6 }

/**
 * "Escuchá y tocá": suena una palabra y se elige entre varias. Nivel 1: primero las cortas del tema,
 * entre 3 que suenan muy distinto. Nivel 2: primero las del tema, entre 4 al azar. Nivel 3: primero las
 * largas, entre 6 que se parecen.
 */
export function rondasParaEscuchar(mision: Mision, nivel: Nivel = 2, azar: Azar = Math.random): Ronda[] {
  const delTema = palabrasDelTema(mision).filter(esPalabraDeJuego)
  const delCuento = [...new Set((mision.cuento?.glosario ?? []).map((g) => g.en))].filter((p) => esPalabraDeJuego(p) && !delTema.includes(p))
  const porTema = [...mezclar(delTema, azar), ...mezclar(delCuento, azar)]
  if (porTema.length < 4) return []
  const palabras =
    nivel === 1
      ? ordenarPor(porTema, (p) => (p.length <= CORTA ? 0 : 1))
      : nivel === 3
        ? ordenarPor(mezclar(porTema, azar), (p) => -p.length)
        : porTema
  const cuantas = Math.min(OPCIONES_ESCUCHA[nivel], palabras.length) - 1
  return palabras.slice(0, RONDAS_ESCUCHA).map((palabra) => ({
    palabra,
    opciones: mezclar([palabra, ...distractores(palabra, palabras, cuantas, nivel, azar)], azar),
  }))
}

export const JUEGOS = [
  { id: 'memoria', titulo: 'Memoria', descripcion: 'Juntá cada palabra en inglés con su traducción.' },
  { id: 'atrapa', titulo: 'Atrapá la palabra', descripcion: 'Tocá la palabra que completa la oración.' },
  { id: 'escucha', titulo: 'Escuchá y tocá', descripcion: 'Escuchá una palabra y tocá la que dijo.' },
] as const
export type IdJuego = (typeof JUEGOS)[number]['id']

/** Si un tema tiene con qué armar cada juego. */
export const puedeJugar = (mision: Mision, juego: IdJuego): boolean =>
  juego === 'memoria'
    ? parejasDeMemoria(mision).length >= 4
    : juego === 'atrapa'
      ? oracionesParaAtrapar(mision).length >= 2
      : rondasParaEscuchar(mision).length >= 4
