// Qué audios grabados hay y cómo se encuentran. Los mp3 están en public/audio/ y se piden de a
// uno cuando hacen falta; estos índices los escribe scripts/katy-voz/katy-voz.mjs.
import audiosIngles from './audios-ingles.json'
import audiosKaty from './audios-katy.json'

export type Idioma = 'es' | 'en'
/** En qué idioma habla Katy. "ambos": primero en inglés y después en castellano. */
export type IdiomaKaty = Idioma | 'ambos'

type Entrada = { momento: string; es?: string; en?: string; archivos: Partial<Record<Idioma, string>> }

const KATY = audiosKaty as Record<string, Entrada>
const INGLES = audiosIngles as Record<string, Entrada>

/** Un tramo para reproducir: el audio grabado si hay, y el texto para la voz de la compu si no. */
export type Clip = {
  texto: string
  idioma: Idioma
  archivo?: string
  /** La dirección completa de un audio que no es de la app: la grabación de la alumna. Sin respaldo. */
  url?: string
  /** Modo Tortuga: el mismo audio, más despacio. */
  lento?: boolean
  /** Modo Conejo (solo en pronunciación): el mismo audio, más rápido. */
  rapido?: boolean
}

/** La misma clave que usa el script para nombrar los audios en inglés (ver katy-voz). */
export function claveDeTexto(texto: string): string {
  return texto
    .normalize('NFKD')
    .replace(/[^ -~]/g, '') // sin tildes ni signos fuera del ASCII, como el script
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Las palabras sueltas se grabaron como "Under.": suena igual que "under". Un "?" o "!" sí cambia cómo se dice. */
const comoSuena = (texto: string) => texto.toLowerCase().replace(/\.$/, '')

/** Una oración o palabra en inglés, con la voz nativa grabada si existe para ese texto. */
export function clipIngles(texto: string, lento = false): Clip {
  const entrada = INGLES[claveDeTexto(texto)]
  const archivo = entrada?.en && comoSuena(entrada.en) === comoSuena(texto) ? entrada.archivos.en : undefined
  return { texto, idioma: 'en', archivo, lento }
}

/** Una explicación de Katy en castellano (regla, analogía, pista…). Si el texto cambió, no usa el audio viejo. */
export function clipExplicacion(id: string, texto: string): Clip {
  const entrada = KATY[id]
  const archivo = entrada?.es === texto ? entrada.archivos.es : undefined
  return { texto, idioma: 'es', archivo }
}

/** Una frase fija de Katy, en el idioma o los idiomas que eligió el adulto. */
export function clipsDeKaty(id: string, idioma: IdiomaKaty): Clip[] {
  const entrada = KATY[id]
  if (!entrada) return []
  const idiomas: Idioma[] = idioma === 'ambos' ? ['en', 'es'] : [idioma]
  return idiomas.flatMap((i) => {
    const texto = entrada[i]
    return texto ? [{ texto, idioma: i, archivo: entrada.archivos[i] }] : []
  })
}

export function existeFraseDeKaty(id: string): boolean {
  return id in KATY
}

/** Todos los archivos que nombran los índices, para el test que controla que existan. */
export function archivosDelCatalogo(): string[] {
  return [...Object.values(KATY), ...Object.values(INGLES)].flatMap((e) => Object.values(e.archivos))
}

/** Lo que dice Katy al empezar cada tipo de ejercicio. */
export const CONSIGNA_KATY = { completar: 'consigna-completar', ordenar: 'consigna-ordenar', 'encontrar-error': 'consigna-error' } as const

// Frases de festejo y de ánimo: se van turnando para que Katy no repita siempre lo mismo.
export const FESTEJOS = [
  'bien-lograste',
  'genial',
  'excelente',
  'eso-es',
  'perfecto',
  'segui-asi',
  'sabia-que-podias',
  'cada-vez-mejor',
  'bravo',
  'que-bien-lo-hiciste',
  'sos-una-genia',
  'cuanto-aprendiste',
  'le-agarras-la-mano',
  'increible',
] as const

export const ANIMOS = ['no-pasa-nada', 'equivocarse-es-aprender', 'vos-podes', 'tranqui', 'mira-con-calma', 'ya-casi', 'pensemos-juntas', 'cada-error-ensena', 'a-mi-tambien', 'no-hay-apuro'] as const

const CLAVE_TURNOS = 'ea-turnos-katy'
let turnos: Record<string, number> | undefined

function leerTurnos(): Record<string, number> {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(CLAVE_TURNOS) ?? '{}')
    return datos && typeof datos === 'object' ? (datos as Record<string, number>) : {}
  } catch {
    return {}
  }
}

/**
 * La que sigue de la lista, sin azar: no repite ninguna hasta haber dicho todas. El turno queda
 * guardado en el dispositivo, para que al volver a abrir la app no empiece siempre por la misma.
 */
export function turnar<T>(clave: string, lista: readonly T[]): T {
  turnos ??= leerTurnos()
  const n = Number.isInteger(turnos[clave]) ? turnos[clave] : 0
  turnos[clave] = (n + 1) % lista.length
  try {
    localStorage.setItem(CLAVE_TURNOS, JSON.stringify(turnos))
  } catch {
    // Sin localStorage se turnan igual mientras la app esté abierta.
  }
  return lista[n % lista.length]
}

/** Una frase fija y sus otras versiones grabadas: "casi", "casi-2", "casi-3"… */
export function versionesDe(id: string): string[] {
  const versiones = [id]
  while (existeFraseDeKaty(`${id}-${versiones.length + 1}`)) versiones.push(`${id}-${versiones.length + 1}`)
  return versiones
}

/** Como clipsDeKaty, pero cada vez con otra de las versiones de la frase. */
export function clipsTurnados(id: string, idioma: IdiomaKaty): Clip[] {
  return clipsDeKaty(turnar(id, versionesDe(id)), idioma)
}

export const clipsDeFestejo = (idioma: IdiomaKaty): Clip[] => clipsDeKaty(turnar('festejos', FESTEJOS), idioma)
/** Al acertar a la primera, que es lo más frecuente: las frases propias de ese momento y todos los festejos. */
export const clipsALaPrimera = (idioma: IdiomaKaty): Clip[] =>
  clipsDeKaty(turnar('a-la-primera', [...versionesDe('bien-primera'), ...FESTEJOS]), idioma)
export const clipsDeAnimo = (idioma: IdiomaKaty): Clip[] => clipsDeKaty(turnar('animos', ANIMOS), idioma)
