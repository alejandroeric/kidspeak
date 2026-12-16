import type { EjercicioDeUnidad, EstrategiaDeUnidad, TemaDeUnidad } from '@/contenido'
import { oracionCompleta } from '@/mision/mision'
import { PEDAGOGIA_BASE } from '../../supabase/functions/_shared/curriculo/index.ts'

// Katy adaptativa (Etapa 7): qué ayuda da "¿No entendí?" y en qué orden. Todo lo decide el código
// con la escalera de pedagogia.json; la IA solo entra cuando se terminan las ayudas preparadas.

/** Los escalones de la escalera, más "significado" (la traducción), que pide el botón "Las palabras". */
export type Escalon =
  | 'pista'
  | 'regla-simple'
  | 'analogia'
  | 'comparar-espanol'
  | 'bloques-color'
  | 'ejemplo-cotidiano'
  | 'paso-a-paso'
  | 'modelo-y-repetir'
  | 'significado'

export type TipoError = 'forma-del-verbo' | 'falta-ayudante' | 'orden' | 'trampa-del-espanol' | 'palabra-equivocada' | 'ortografia'

/** Los 4 botones de "¿Qué parte no entendiste?". */
export type ParteDuda = 'regla' | 'palabras' | 'ejemplo' | 'armar'

export const PARTES_DUDA: { id: ParteDuda; texto: string }[] = [
  { id: 'regla', texto: 'La regla' },
  { id: 'palabras', texto: 'Las palabras' },
  { id: 'ejemplo', texto: 'El ejemplo' },
  { id: 'armar', texto: 'Cómo armar la oración' },
]

/** Qué escalones responden a cada botón, en orden. */
export const RUTA_DE_PARTE: Record<ParteDuda, Escalon[]> = {
  regla: ['regla-simple', 'comparar-espanol'],
  palabras: ['significado', 'analogia'],
  ejemplo: ['ejemplo-cotidiano', 'modelo-y-repetir'],
  armar: ['bloques-color', 'paso-a-paso'],
}

/** Orden de la escalera; "significado" va justo después de la pista. */
const ORDEN: Escalon[] = [...PEDAGOGIA_BASE.escalera]
  .sort((a, b) => a.orden - b.orden)
  .map((e) => e.id as Escalon)
  .flatMap((id) => (id === 'pista' ? [id, 'significado' as const] : [id]))

/** Por qué escalón empezar según el tipo de error (pedagogia.json). */
export function escalonParaError(tipo: TipoError | undefined): Escalon | undefined {
  return PEDAGOGIA_BASE.tiposDeError.find((t) => t.id === tipo)?.empezarPor as Escalon | undefined
}

/** Frase grabada de Katy que presenta cada escalón. */
export const CLIP_DE_ESCALON: Record<Escalon, string> = {
  pista: 'ayuda-pista',
  'regla-simple': 'ayuda-regla',
  analogia: 'ayuda-analogia',
  'comparar-espanol': 'ayuda-castellano',
  'bloques-color': 'ayuda-bloques',
  'ejemplo-cotidiano': 'ayuda-ejemplo',
  'paso-a-paso': 'ayuda-paso-a-paso',
  'modelo-y-repetir': 'ayuda-mostrar',
  significado: 'otra-forma',
}

// ---------- Tipo de error: lo clasifica el código cuando puede ----------

const sinTilde = (s: string) => s.trim().toLowerCase()

/** Distancia de edición chica (para saber si escribió "casi" la palabra). */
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

/** Misma raíz, otra terminación: play / plays, swim / swims, watch / watches. */
const otraTerminacion = (dada: string, bien: string) => {
  const [corta, larga] = dada.length < bien.length ? [dada, bien] : [bien, dada]
  return corta.length >= 2 && larga.startsWith(corta) && /^(s|es|ing|ed|d)$/.test(larga.slice(corta.length))
}

function errorDePalabra(dada: string, correctas: string[], opciones: string[] = []): TipoError | undefined {
  const d = sinTilde(dada)
  if (!d) return undefined
  const bien = correctas.map(sinTilde)
  if (bien.some((b) => otraTerminacion(d, b))) return 'forma-del-verbo'
  // "Casi" escrita: 1 letra de diferencia (2 en palabras largas). Así "am" por "is" no cuenta como ortografía.
  if (bien.some((b) => distancia(d, b) <= Math.max(1, Math.floor(b.length / 4)))) return 'ortografia'
  if (opciones.map(sinTilde).includes(d)) return 'palabra-equivocada'
  return undefined
}

/**
 * Qué tipo de error cometió, si el código lo puede saber. `respuesta`: lo que eligió o escribió
 * (en encontrar el error, la corrección que eligió; si tocó otra palabra, no hay respuesta).
 */
export function clasificarError(e: EjercicioDeUnidad, respuesta?: string): TipoError | undefined {
  if (e.tipo === 'ordenar') return 'orden'
  if (respuesta === undefined) return undefined
  if (e.tipo === 'completar') return errorDePalabra(respuesta, e.respuestas, e.opciones)
  return errorDePalabra(respuesta, [e.correccion], [e.palabras[e.indiceError]]) ?? 'palabra-equivocada'
}

// ---------- Contenido de cada escalón para un ejercicio ----------

export type Ayuda = { escalon: Escalon | 'ia'; texto: string; ejemplo?: { en: string; es: string } }

type Fuentes = { tema?: TemaDeUnidad; estrategias: readonly EstrategiaDeUnidad[]; ejercicios: readonly EjercicioDeUnidad[] }

/** La ayuda de un escalón para este ejercicio, o undefined si no hay con qué armarla. */
export function ayudaDe(escalon: Escalon, e: EjercicioDeUnidad, { tema, estrategias, ejercicios }: Fuentes): Ayuda | undefined {
  const estrategia = estrategias.find((s) => s.tema === e.tema && s.tipo === escalon)
  if (estrategia) return { escalon, texto: estrategia.texto, ejemplo: estrategia.ejemplo }
  const parte = tema?.partes.find((p) => p.id === e.parte)
  switch (escalon) {
    case 'pista':
      return { escalon, texto: e.pista }
    case 'significado':
      return { escalon, texto: `La oración quiere decir: "${e.traduccion}"` }
    case 'regla-simple':
      if (!tema) return undefined
      return { escalon, texto: parte ? `${tema.regla} ${parte.explicacion}` : tema.regla, ejemplo: parte?.ejemplos[0] }
    case 'analogia':
      return tema && { escalon, texto: tema.analogia }
    case 'comparar-espanol':
      return tema && { escalon, texto: tema.trampaDelEspanol }
    case 'ejemplo-cotidiano': {
      const ej = parte?.ejemplos.find((x) => x.en !== oracionCompleta(e))
      return ej && { escalon, texto: 'Mirá otra oración que se arma igual:', ejemplo: ej }
    }
    case 'modelo-y-repetir': {
      // Un gemelo resuelto (mismo tema, parte y tipo); el suyo lo sigue haciendo ella.
      const gemelo = ejercicios.find((x) => x.id !== e.id && x.tema === e.tema && x.parte === e.parte && x.tipo === e.tipo)
      return (
        gemelo && {
          escalon,
          texto: 'Mirá cómo va uno igual. Después probá el tuyo.',
          ejemplo: { en: oracionCompleta(gemelo), es: gemelo.traduccion },
        }
      )
    }
    default:
      return undefined // bloques de color y paso a paso solo vienen escritos en las estrategias
  }
}

/** Escalones con contenido para este ejercicio, en el orden de la escalera. */
export const escalonesDisponibles = (e: EjercicioDeUnidad, fuentes: Fuentes) => ORDEN.filter((s) => ayudaDe(s, e, fuentes))

// ---------- Qué escalón sigue ----------

export type PedidoAyuda = { parte?: ParteDuda }

/**
 * El próximo escalón: nunca uno ya dado. Con un botón de parte, el primero libre de su ruta.
 * Si no, el que le sirvió antes (o el que corresponde al error) y después sigue la escalera en orden.
 * Undefined: se terminaron las ayudas preparadas.
 */
export function siguienteEscalon(
  disponibles: readonly Escalon[],
  dados: readonly Escalon[],
  pedido: PedidoAyuda,
  preferido?: Escalon,
): Escalon | undefined {
  const libre = (s: Escalon | undefined): s is Escalon => !!s && disponibles.includes(s) && !dados.includes(s)
  if (pedido.parte) {
    const deLaParte = RUTA_DE_PARTE[pedido.parte].find(libre)
    if (deLaParte) return deLaParte
  }
  const sinContarPista = dados.filter((d) => d !== 'pista')
  if (sinContarPista.length === 0 && libre(preferido)) return preferido
  const ultimo = dados.at(-1)
  const desde = ultimo ? ORDEN.indexOf(ultimo) : -1
  return ORDEN.slice(desde + 1).find(libre) ?? ORDEN.find(libre)
}
