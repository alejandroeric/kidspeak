import { CUENTOS, PALABRA_EN, type Cuento, type PreguntaCuento } from '@/contenido'
import tiempos from '@/voz/cuentos-tiempos.json'

// Lógica del cuento, sin pantallas: en qué palabras se parte, cuál suena en cada momento y qué significa.

/** Un trozo de una oración: una palabra (numerada en todo el cuento) o lo que hay entre palabras. */
export type Parte = { palabra: true; texto: string; i: number } | { palabra: false; texto: string }

/** Cada oración partida en palabras y signos. La numeración sigue la de palabrasDe(), igual que los tiempos grabados. */
export function partesDelCuento(oraciones: readonly string[]): Parte[][] {
  let i = 0
  return oraciones.map((oracion) => {
    const partes: Parte[] = []
    let desde = 0
    for (const m of oracion.matchAll(PALABRA_EN)) {
      if (m.index > desde) partes.push({ palabra: false, texto: oracion.slice(desde, m.index) })
      partes.push({ palabra: true, texto: m[0], i: i++ })
      desde = m.index + m[0].length
    }
    if (desde < oracion.length) partes.push({ palabra: false, texto: oracion.slice(desde) })
    return partes
  })
}

/** Primera y última palabra (numeradas en todo el cuento) de cada oración. */
export function limitesDeOraciones(partes: Parte[][]): [number, number][] {
  return partes.map((p) => {
    const nums = p.flatMap((x) => (x.palabra ? [x.i] : []))
    return [nums[0], nums[nums.length - 1]]
  })
}

/** La palabra que está sonando en el segundo `t`: la última que ya empezó (-1 si todavía ninguna). */
export function palabraEnElTiempo(tiempos: readonly (readonly [number, number])[], t: number): number {
  let i = -1
  while (i + 1 < tiempos.length && tiempos[i + 1][0] <= t) i++
  return i
}

/** La oración donde está la palabra `i`. */
export const oracionDePalabra = (limites: readonly [number, number][], i: number) => limites.findIndex(([desde, hasta]) => i >= desde && i <= hasta)

/** El audio grabado del cuento y cuándo suena cada palabra (solo los preparados lo tienen). */
export type AudioCuento = { archivo: string; palabras: [number, number][] }
/**
 * El cuento preparado, si es ese. Un cuento armado por la IA puede tener el mismo id que uno preparado
 * (por ejemplo "cuento-present-simple") pero otro texto: la grabación y el dibujo solo van si el texto es el mismo.
 */
function cuentoPreparado(cuento: Pick<Cuento, 'id' | 'oraciones'>): Cuento | undefined {
  const preparado = CUENTOS.find((c) => c.id === cuento.id)
  const mismoTexto = preparado?.oraciones.map((o) => o.en).join('\n') === cuento.oraciones.map((o) => o.en).join('\n')
  return mismoTexto ? preparado : undefined
}

export function audioDeCuento(cuento: Pick<Cuento, 'id' | 'oraciones'>): AudioCuento | undefined {
  return cuentoPreparado(cuento) && (tiempos as unknown as Record<string, AudioCuento>)[cuento.id]
}

/**
 * Qué se ve en el dibujo de cada cuento preparado (public/img/cuentos/<tema>.webp).
 */
const ESCENAS: Partial<Record<string, string>> = {
  'to-be': 'Katy salta contenta en el jardín con la conejita, la ranita y el osito, que traen globos.',
  'present-simple': 'El pingüino nada en el mar y Katy lo mira desde la arena.',
  'have-got': 'Picnic: el osito tiene un frasco de miel, la conejita tres zanahorias y el perrito una pelota grande. Katy festeja con ellos.',
  can: 'Katy dibuja en el jardín mientras la ranita salta, el zorrito corre y el osito baila.',
  preposiciones: 'Un living: Katy está al lado de la puerta y el perrito busca su pelota, que asoma detrás del sofá.',
  plurales: 'Katy en la granja, con dos vacas, cinco ovejas y cuatro ratoncitos en tres cajas.',
}

export function escenaDeCuento(cuento: Pick<Cuento, 'id' | 'oraciones'>): { archivo: string; alt: string } | undefined {
  const tema = cuentoPreparado(cuento)?.tema
  const alt = tema && ESCENAS[tema]
  return alt ? { archivo: tema, alt } : undefined
}

export const significado = (cuento: Pick<Cuento, 'glosario'>, palabra: string) => cuento.glosario.find((g) => g.en === palabra.toLowerCase())?.es

/** ¿Es correcta esta respuesta? En las de opciones, el número de opción; en las de verdadero o falso, true o false. */
export const esCorrecta = (p: PreguntaCuento, respuesta: number | boolean) =>
  p.tipo === 'opciones' ? respuesta === p.correcta : respuesta === p.verdadera

/** Una palabra con los signos pegados a ella (comillas, puntos), para que nunca queden solos en otro renglón. */
export type Trozo = { palabra: Extract<Parte, { palabra: true }>; antes: string; despues: string } | { espacio: string }

export function trozosDeOracion(partes: Parte[]): Trozo[] {
  const trozos: Trozo[] = []
  let antes = ''
  partes.forEach((p, n) => {
    if (p.palabra) {
      trozos.push({ palabra: p, antes, despues: '' })
      antes = ''
      return
    }
    // Lo pegado al final de la palabra anterior, el espacio del medio y lo pegado al principio de la siguiente.
    const [, pegadoAtras = '', medio = '', pegadoAdelante = ''] = /^(\S*)(\s*)(\S*)$/.exec(p.texto) ?? []
    const anterior = trozos.at(-1)
    if (n === 0 || !anterior || !('palabra' in anterior)) antes += p.texto
    else if (!medio) anterior.despues += p.texto
    else {
      anterior.despues += pegadoAtras
      trozos.push({ espacio: medio })
      antes = pegadoAdelante
    }
  })
  return trozos
}
