import { palabrasDe } from '@/contenido'
import { opcionesDeCorreccion, oracionCompleta, type Mision } from '@/mision/mision'
import type { Nivel } from './nivelJuegos'

// Los juegos se arman solos con lo que ya trae cada tema (el de la tarea o uno preparado):
// el glosario del cuento (palabra y traducción), el vocabulario y los ejercicios.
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

/** Las palabras importantes de uno o más temas: el vocabulario y las palabras clave del cuento, sin repetir. */
function palabrasDelTema(misiones: readonly Mision[]): string[] {
  const todas = misiones.flatMap((m) => [...m.tema.vocabulario, ...(m.cuento?.palabrasClave ?? [])]).map((p) => p.trim().toLowerCase())
  return [...new Set(todas)]
}

/** Las del vocabulario que son una sola palabra y no de las chiquitas. */
export const palabrasSueltas = (misiones: readonly Mision[]) => palabrasDelTema(misiones).filter(esPalabraDeJuego)

const glosarioDe = (misiones: readonly Mision[]) => misiones.flatMap((m) => m.cuento?.glosario ?? [])

// ---------- Variedad ----------

/** Con qué se arma una partida. `misiones`: el tema elegido (puede ser más de una tarea, o todos los temas en "Mezcla de todo"). */
export type Fuente = {
  misiones: readonly Mision[]
  /** Los otros temas: completan cuando al elegido le faltan palabras u oraciones nuevas. */
  apoyo?: readonly Mision[]
  /** Lo que ya salió en este juego, de lo más viejo a lo más nuevo. */
  vistas?: readonly string[]
}

/**
 * Elige para una partida sin repetir lo que salió hace poco. Primero lo nuevo del tema; si no alcanza, al menos la
 * mitad sigue siendo del tema (lo que salió hace más tiempo) y el resto, nuevo de otros temas. Dentro de cada grupo
 * respeta el orden en que viene (el del nivel).
 */
export function elegir<T>(
  propias: readonly T[],
  otras: readonly T[],
  cuantas: number,
  vistas: readonly string[],
  clave: (x: T) => string,
  choca: (a: T, b: T) => boolean = (a, b) => clave(a) === clave(b),
): T[] {
  const orden = new Map(vistas.map((v, i) => [v, i]))
  const nuevas = (l: readonly T[]) => l.filter((x) => !orden.has(clave(x)))
  const yaVistas = (l: readonly T[]) =>
    ordenarPor(
      l.filter((x) => orden.has(clave(x))),
      (x) => orden.get(clave(x))!,
    )
  const elegidas: T[] = []
  const sumar = (lista: readonly T[], hasta: number) => {
    for (const x of lista) {
      if (elegidas.length >= hasta) return
      if (!elegidas.some((e) => choca(e, x))) elegidas.push(x)
    }
  }
  sumar(nuevas(propias), cuantas)
  sumar(yaVistas(propias), Math.ceil(cuantas / 2))
  sumar(nuevas(otras), cuantas)
  sumar(yaVistas(propias), cuantas)
  sumar(yaVistas(otras), cuantas)
  return elegidas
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

/** Un personaje del cuento ("dan" = "Dan"): no hay nada que traducir. */
const esNombrePropio = (g: Pareja) => g.es !== g.en && g.es.toLowerCase() === g.en

/** Las palabras con traducción de unos temas, en el orden del nivel. */
export function parejasDe(misiones: readonly Mision[], nivel: Nivel, azar: Azar): Pareja[] {
  const glosario = mezclar(glosarioDe(misiones), azar).filter((g) => esPalabraDeJuego(g.en) && !/[()]/.test(g.es) && !esNombrePropio(g))
  const importantes = new Set(palabrasDelTema(misiones))
  if (nivel === 3) return ordenarPor(glosario, (g) => -g.en.length)
  const porTema = ordenarPor(glosario, (g) => (importantes.has(g.en) ? 0 : 1))
  return nivel === 1 ? ordenarPor(porTema, (g) => (g.en.length <= CORTA ? 0 : 1)) : porTema
}

/**
 * Las parejas de Memoria: palabras de los cuentos con su traducción, sin palabras chiquitas ni traducciones
 * repetidas. Nivel 1: primero las cortas del tema. Nivel 2: primero las del tema. Nivel 3: primero las más largas.
 */
export function parejasDeMemoria({ misiones, apoyo = [], vistas = [] }: Fuente, nivel: Nivel = 2, azar: Azar = Math.random): Pareja[] {
  return elegir(
    parejasDe(misiones, nivel, azar),
    parejasDe(apoyo, nivel, azar),
    PAREJAS_POR_NIVEL[nivel],
    vistas,
    (g) => g.en,
    (a, b) => a.en === b.en || a.es === b.es,
  ).map(({ en, es }) => ({ en, es }))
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

/** Una oración con hueco. Sin `pista` es una del cuento: se muestra su traducción como ayuda. */
export type OracionAtrapa = { oracion: string; respuestas: readonly string[]; opciones: readonly string[]; traduccion: string; pista?: string }
export const RONDAS_ATRAPA = 6
const largoDe = (oracion: string) => palabrasDe(oracion).length

/** Las oraciones del cuento con una palabra del tema tapada, con 3 palabras para confundir (más parecidas cuanto más alto el nivel). */
function oracionesDelCuento(mision: Mision, nivel: Nivel, azar: Azar): OracionAtrapa[] {
  const delTema = new Set(palabrasDelTema([mision]).filter(esPalabraDeJuego))
  const otras = [
    ...new Set([
      ...delTema,
      ...glosarioDe([mision])
        .map((g) => g.en)
        .filter(esPalabraDeJuego),
    ]),
  ]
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
      nivel,
      azar,
    ).map(comoVa)
    if (confunden.length < 2) return []
    return [{ oracion: o.en.replace(new RegExp(`\\b${tapada}\\b`), '___'), respuestas: [tapada], opciones: [tapada, ...confunden], traduccion: o.es }]
  })
}

/** Los ejercicios de un tema como oraciones con hueco: los de completar, y los de encontrar el error con esa palabra tapada. */
function oracionesDeEjercicios(mision: Mision): OracionAtrapa[] {
  return [...mision.propios, ...(mision.extra?.ejercicios ?? [])]
    .filter((e) => e.tema === mision.tema.id)
    .flatMap((e): OracionAtrapa[] => {
      if (e.tipo === 'completar')
        return [{ oracion: e.oracion, respuestas: e.respuestas, opciones: e.opciones, traduccion: e.traduccion, pista: e.pista }]
      if (e.tipo !== 'encontrar-error') return []
      const conHueco = oracionCompleta({ ...e, correccion: '___' })
      const opciones = opcionesDeCorreccion(e, mision.banco.ejercicios)
      // La pista de estos habla de encontrar la palabra que está mal: acá se muestra la traducción.
      return [{ oracion: conHueco, respuestas: [e.correccion], opciones, traduccion: e.traduccion }]
    })
}

/** Las oraciones de unos temas, en el orden del nivel. */
function oracionesDe(misiones: readonly Mision[], nivel: Nivel, azar: Azar): OracionAtrapa[] {
  const deEjercicios = mezclar(misiones.flatMap(oracionesDeEjercicios), azar)
  const delCuento = mezclar(
    misiones.flatMap((m) => oracionesDelCuento(m, nivel, azar)),
    azar,
  )
  if (nivel === 1)
    return ordenarPor([...deEjercicios, ...delCuento], (e) => largoDe(e.oracion)).map((e) => {
      const correcta = e.opciones.find((o) => e.respuestas.includes(o)) ?? e.respuestas[0]
      return { ...e, opciones: [correcta, ...distractores(correcta, e.opciones, 2, 1, azar)] }
    })
  if (nivel === 2) return [...deEjercicios, ...delCuento]
  return [...ordenarPor(delCuento, (e) => -largoDe(e.oracion)), ...ordenarPor(deEjercicios, (e) => -largoDe(e.oracion))]
}

/**
 * Las oraciones de "Atrapá la palabra". Nivel 1: las más cortas, con 3 opciones bien distintas. Nivel 2: las de los
 * ejercicios y después las del cuento, al azar. Nivel 3: primero las más largas del cuento, con opciones parecidas.
 */
export function oracionesParaAtrapar({ misiones, apoyo = [], vistas = [] }: Fuente, nivel: Nivel = 2, azar: Azar = Math.random): OracionAtrapa[] {
  return elegir(oracionesDe(misiones, nivel, azar), oracionesDe(apoyo, nivel, azar), RONDAS_ATRAPA, vistas, (o) => o.oracion)
}

export type Ronda = { palabra: string; opciones: string[] }
export const RONDAS_ESCUCHA = 8
export const OPCIONES_ESCUCHA: Record<Nivel, number> = { 1: 3, 2: 4, 3: 6 }

// Suenan igual: nunca juntas entre las opciones, porque escuchando no se pueden distinguir.
const SUENAN_IGUAL = [
  'see sea',
  'son sun',
  'hear here',
  'know no',
  'right write',
  'red read',
  'blue blew',
  'eight ate',
  'wear where',
  'buy bye',
  'meet meat',
  'our hour',
  'one won',
  'four for',
  'week weak',
  'flower flour',
].map((g) => g.split(' '))
const suenanIgual = (a: string, b: string) => a !== b && SUENAN_IGUAL.some((g) => g.includes(a) && g.includes(b))

/** Las palabras para escuchar de unos temas, en el orden del nivel. */
function palabrasParaEscuchar(misiones: readonly Mision[], nivel: Nivel, azar: Azar): string[] {
  const delTema = palabrasSueltas(misiones)
  const delCuento = [...new Set(glosarioDe(misiones).map((g) => g.en))].filter((p) => esPalabraDeJuego(p) && !delTema.includes(p))
  const porTema = [...mezclar(delTema, azar), ...mezclar(delCuento, azar)]
  if (nivel === 1) return ordenarPor(porTema, (p) => (p.length <= CORTA ? 0 : 1))
  return nivel === 3 ? ordenarPor(mezclar(porTema, azar), (p) => -p.length) : porTema
}

/**
 * "Escuchá y tocá": suena una palabra y se elige entre varias. Nivel 1: primero las cortas del tema,
 * entre 3 que suenan muy distinto. Nivel 2: primero las del tema, entre 4 al azar. Nivel 3: primero las
 * largas, entre 6 que se parecen.
 */
export function rondasParaEscuchar({ misiones, apoyo = [], vistas = [] }: Fuente, nivel: Nivel = 2, azar: Azar = Math.random): Ronda[] {
  const propias = palabrasParaEscuchar(misiones, nivel, azar)
  if (propias.length < 4) return []
  const palabras = elegir(propias, palabrasParaEscuchar(apoyo, nivel, azar), RONDAS_ESCUCHA, vistas, (p) => p)
  const paraConfundir = [...new Set([...propias, ...palabras])]
  return palabras.map((palabra) => {
    const otras = paraConfundir.filter((o) => !suenanIgual(o, palabra))
    return { palabra, opciones: mezclar([palabra, ...distractores(palabra, otras, OPCIONES_ESCUCHA[nivel] - 1, nivel, azar)], azar) }
  })
}

export const JUEGOS = [
  { id: 'memoria', titulo: 'Memoria', descripcion: 'Juntá cada palabra en inglés con su traducción.' },
  { id: 'atrapa', titulo: 'Atrapá la palabra', descripcion: 'Tocá la palabra que completa la oración.' },
  { id: 'escucha', titulo: 'Escuchá y tocá', descripcion: 'Escuchá una palabra y tocá la que dijo.' },
] as const
export type IdJuego = (typeof JUEGOS)[number]['id']

/** Si un tema tiene con qué armar cada juego. */
export function puedeJugar(misiones: readonly Mision[], juego: IdJuego): boolean {
  const fuente = { misiones }
  if (juego === 'memoria') return parejasDeMemoria(fuente).length >= 4
  return juego === 'atrapa' ? oracionesParaAtrapar(fuente).length >= 2 : rondasParaEscuchar(fuente).length >= 4
}
