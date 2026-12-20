import type { EjercicioDeUnidad } from '@/contenido'
import type { Mision } from '@/mision/mision'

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

export type Pareja = { en: string; es: string }
export const PAREJAS_MEMORIA = 6

/**
 * Las parejas de Memoria: palabras del glosario del cuento con su traducción. Primero las que son
 * importantes en el tema; si no alcanzan, otras del cuento. Sin palabras chiquitas ni traducciones repetidas.
 */
export function parejasDeMemoria(mision: Mision, azar: Azar = Math.random): Pareja[] {
  const glosario = (mision.cuento?.glosario ?? []).filter((g) => esPalabraDeJuego(g.en) && !/[()]/.test(g.es))
  const importantes = new Set(palabrasDelTema(mision))
  const ordenadas = [
    ...mezclar(
      glosario.filter((g) => importantes.has(g.en)),
      azar,
    ),
    ...mezclar(
      glosario.filter((g) => !importantes.has(g.en)),
      azar,
    ),
  ]
  const elegidas: Pareja[] = []
  for (const g of ordenadas) {
    if (elegidas.length === PAREJAS_MEMORIA) break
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
export const RONDAS_ATRAPA = 6

/** Las oraciones de "Atrapá la palabra": los ejercicios de completar del tema, sin repetir. */
export function oracionesParaAtrapar(mision: Mision, azar: Azar = Math.random): Completar[] {
  const todos = mision.estaciones.flatMap((e) => e.ejercicios)
  const completar = todos.filter((e): e is Completar => e.tipo === 'completar' && e.tema === mision.tema.id)
  const sinRepetir = completar.filter((e, i) => completar.findIndex((x) => x.oracion === e.oracion) === i)
  return mezclar(sinRepetir, azar).slice(0, RONDAS_ATRAPA)
}

export type Ronda = { palabra: string; opciones: string[] }
export const RONDAS_ESCUCHA = 8

/** "Escuchá y tocá": suena una palabra (primero las importantes del tema; si faltan, otras del cuento) y se elige entre 4. */
export function rondasParaEscuchar(mision: Mision, azar: Azar = Math.random): Ronda[] {
  const delTema = palabrasDelTema(mision).filter(esPalabraDeJuego)
  const delCuento = [...new Set((mision.cuento?.glosario ?? []).map((g) => g.en))].filter((p) => esPalabraDeJuego(p) && !delTema.includes(p))
  const palabras = [...mezclar(delTema, azar), ...mezclar(delCuento, azar)]
  if (palabras.length < 4) return []
  return palabras.slice(0, RONDAS_ESCUCHA).map((palabra) => ({
    palabra,
    opciones: mezclar(
      [
        palabra,
        ...mezclar(
          palabras.filter((p) => p !== palabra),
          azar,
        ).slice(0, 3),
      ],
      azar,
    ),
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
