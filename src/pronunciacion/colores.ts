import type { Alternativa } from './reconocedor'

// Verde, amarillo o naranja suave por palabra, calculado por el código (nunca rojo ni puntaje).
// El reconocedor tiende a "corregir" hacia la palabra probable, así que se mira también lo que casi
// entendió (sus otras alternativas y palabras parecidas), con tolerancia para voces de chicos.

export type Color = 'verde' | 'amarillo' | 'naranja'
export type PalabraColoreada = { palabra: string; color: Color }

/** La forma de evaluar, para poder cambiarla más adelante por otra (por ejemplo, una del servidor). */
export type PronunciationScorer = (esperado: string, alternativas: readonly Alternativa[]) => PalabraColoreada[]

/** Por debajo de esto (y si el reconocedor dio un número), lo entendido no cuenta como seguro. */
const CONFIANZA_BAJA = 0.3
/** Qué tan parecida tiene que ser una palabra entendida para contar como "casi". */
const PARECIDO_MINIMO = 0.5

const normal = (p: string) =>
  p
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z']/g, '')

const palabrasDe = (texto: string) => texto.split(/\s+/).map(normal).filter(Boolean)

function distancia(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let diagonal = fila[0]
    fila[0] = i
    for (let j = 1; j <= b.length; j++) {
      const arriba = fila[j]
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = arriba
    }
  }
  return fila[b.length]
}

const parecido = (a: string, b: string) => 1 - distancia(a, b) / Math.max(a.length, b.length)

export const colorearPalabras: PronunciationScorer = (esperado, alternativas) => {
  const [primera, ...otras] = alternativas.map((a) => ({ ...a, palabras: palabrasDe(a.texto) }))
  const todas = alternativas.flatMap((a) => palabrasDe(a.texto))
  const segura = !!primera && !(primera.confianza > 0 && primera.confianza < CONFIANZA_BAJA)
  return esperado
    .split(/\s+/)
    .filter((p) => normal(p))
    .map((palabra) => {
      const p = normal(palabra)
      let color: Color = 'naranja'
      if (primera?.palabras.includes(p)) color = segura ? 'verde' : 'amarillo'
      else if (otras.some((o) => o.palabras.includes(p))) color = 'amarillo'
      else if (todas.some((t) => parecido(p, t) >= PARECIDO_MINIMO)) color = 'amarillo'
      // Las palabras cortitas (a, is, the) el reconocedor las pierde mucho: no se marcan en naranja.
      else if (p.length <= 3) color = 'amarillo'
      return { palabra, color }
    })
}

/** Lo que dice la pantalla según cómo salió. */
export function mensajeDeColores(palabras: readonly PalabraColoreada[], conConsejo = true): string {
  if (palabras.every((p) => p.color === 'verde')) return '¡Se entendió todo! Muy bien dicho.'
  if (!palabras.some((p) => p.color === 'naranja')) return '¡Casi! Lo amarillo se entendió a medias. Probá otra vez.'
  return `Lo naranja todavía cuesta. Escuchá el modelo en Tortuga${conConsejo ? ', mirá el consejo de Katy' : ''} y probá otra vez.`
}

/** El peor color: el que decide si la palabra va al cuaderno (8c). */
export const peorColor = (palabras: readonly PalabraColoreada[]): Color =>
  palabras.some((p) => p.color === 'naranja') ? 'naranja' : palabras.some((p) => p.color === 'amarillo') ? 'amarillo' : 'verde'
