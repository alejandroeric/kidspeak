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

/** Una oración o palabra en inglés, con la voz nativa grabada si existe para ese texto exacto. */
export function clipIngles(texto: string, lento = false): Clip {
  const entrada = INGLES[claveDeTexto(texto)]
  const archivo = entrada?.en === texto ? entrada.archivos.en : undefined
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

// Frases de festejo y de ánimo: se van turnando para que Katy no repita siempre lo mismo.
/** Lo que dice Katy al empezar cada tipo de ejercicio. */
export const CONSIGNA_KATY = { completar: 'consigna-completar', ordenar: 'consigna-ordenar', 'encontrar-error': 'consigna-error' } as const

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

export const ANIMOS = ['no-pasa-nada', 'equivocarse-es-aprender', 'vos-podes', 'tranqui', 'mira-con-calma', 'ya-casi', 'pensemos-juntas'] as const

/** Elige sin azar (así los tests son repetibles), pero cambiando con cada número. */
export function turnar<T>(lista: readonly T[], n: number): T {
  return lista[Math.abs(n) % lista.length]
}
