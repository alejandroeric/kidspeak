import { z } from 'zod'
import { INTENTOS_EXTRA, NIVEL, TRABALENGUAS_NUEVO, type TrabalenguasNuevo } from '../contenido/esquemas.ts'
import { MAPA, SONIDOS, type TemaMapa } from '../curriculo/index.ts'
import { ErrorIA, noGasto, type MotivoError } from '../ia/proveedor.ts'
import { pedirControlado, relojDe, type Dependencias } from './armar.ts'
import { normalizar, palabraNoApta } from './controles.ts'

// Trabalenguas cortos de un tema para "Practicá cómo suena". Se piden una sola vez por tema y quedan guardados.
// La IA escribe el texto y la traducción y dice qué sonido entrena; el consejo es el de ese sonido, que ya está
// escrito y grabado. El código controla que el sonido se repita de verdad.

const SE_PIDEN = 8
const SE_GUARDAN = 6
const MINIMO = 4
/** Es la clave en el cuaderno, y la base acepta hasta 60 letras. */
const LARGO_MAXIMO = 60

const CON_VOZ = /^(th(is|at|ese|ose|ey|em|eir|ere|en|an|e)|.*(o|a|e)ther(s)?)$/
/**
 * Los sonidos que se pueden repetir en un trabalenguas y cómo se reconocen por la escritura.
 * Faltan los que no (el final de las palabras, la vocal floja): esos se practican de a una palabra.
 */
const TIENE_EL_SONIDO: Record<string, (palabra: string) => boolean> = {
  'th-suave': (p) => p.includes('th') && !CON_VOZ.test(p),
  'th-sonora': (p) => CON_VOZ.test(p),
  'v-b': (p) => /[vb]/.test(p),
  'i-corta-larga': (p) => /i|ee|ea/.test(p),
  sh: (p) => p.includes('sh'),
  'h-aspirada': (p) => /^h/.test(p) && !/^(hour|honest)/.test(p),
  's-inicial': (p) => /^s[^aeiouyh]/.test(p),
}
/** En cuántas palabras distintas tiene que estar el sonido. */
const REPETICIONES = 3

const palabrasDe = (texto: string) => normalizar(texto).split(' ')
const repeticiones = (texto: string, sonido: string) => new Set(palabrasDe(texto).filter((p) => TIENE_EL_SONIDO[sonido]?.(p))).size

/** Descarta los que no sirven y se queda con los primeros que sí. */
export function controlarTrabalenguas(datos: unknown, yaExisten: readonly string[] = []) {
  const crudos = (datos as { trabalenguas?: unknown } | null)?.trabalenguas
  if (!Array.isArray(crudos)) return { ok: false as const, problemas: ['Falta la lista "trabalenguas".'] }
  const usados = new Set(yaExisten.map(normalizar))
  const descartados: string[] = []
  const valor = crudos.slice(0, 20).flatMap((crudo, i): TrabalenguasNuevo[] => {
    const forma = TRABALENGUAS_NUEVO.safeParse(crudo)
    const t = forma.data
    const largo = t ? palabrasDe(t.texto).length : 0
    const noApta = t && palabraNoApta([t.texto, t.traduccion])
    const motivo = !t
      ? forma.error!.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ')
      : largo < 4 || largo > 10 || t.texto.length > LARGO_MAXIMO
        ? `tiene que tener de 4 a 10 palabras y hasta ${LARGO_MAXIMO} letras`
        : !(t.sonido in TIENE_EL_SONIDO)
          ? `"${t.sonido}" no es uno de los sonidos`
          : repeticiones(t.texto, t.sonido) < REPETICIONES
            ? `el sonido ${t.sonido} tiene que estar en ${REPETICIONES} palabras distintas o más`
            : usados.has(normalizar(t.texto))
              ? 'está repetido'
              : noApta
                ? `usa "${noApta}", que no es apta para chicos`
                : undefined
    if (motivo) descartados.push(`Trabalenguas ${i + 1}: ${motivo}.`)
    if (!t || motivo) return []
    usados.add(normalizar(t.texto))
    return [t]
  })
  if (valor.length < MINIMO) return { ok: false as const, problemas: [`Sirven ${valor.length}: hacen falta ${MINIMO} o más.`, ...descartados] }
  return { ok: true as const, valor: valor.slice(0, SE_GUARDAN), descartados }
}

export const LISTA_TRABALENGUAS = z.array(TRABALENGUAS_NUEVO)

export type PedidoTrabalenguas = {
  tema: string
  nivel: z.infer<typeof NIVEL>
  /** Palabras del tema, para que hablen de lo que está estudiando. */
  vocabulario: string[]
  /** Los que ya tiene la app: no se pueden repetir. */
  yaExisten?: string[]
  /** Lo que ya se guardó de este tema. */
  previo?: { trabalenguas: TrabalenguasNuevo[]; intentos: number } | null
}

export type ResultadoTrabalenguas =
  | { estado: 'listo'; trabalenguas: TrabalenguasNuevo[]; intentos: number; guardar: boolean }
  | { estado: 'tope' }
  | { estado: 'tema-desconocido' }
  | { estado: 'error'; motivo: MotivoError }

export async function armarTrabalenguas(p: PedidoTrabalenguas, deps: Dependencias, mapa: TemaMapa[] = MAPA): Promise<ResultadoTrabalenguas> {
  const temaMapa = mapa.find((t) => t.id === p.tema)
  if (!temaMapa) return { estado: 'tema-desconocido' }
  const previo = p.previo ?? { trabalenguas: [], intentos: 0 }
  if (previo.trabalenguas.length || previo.intentos >= INTENTOS_EXTRA) return { estado: 'listo', ...previo, guardar: false }

  if (!(await deps.sumarLlamada('trabalenguas'))) return { estado: 'tope' }

  const sonidos = SONIDOS.filter((s) => s.id in TIENE_EL_SONIDO).map((s) => ({ id: s.id, nombre: s.nombre, ejemplos: s.ejemplos }))
  const contexto = JSON.stringify({
    tema: { titulo: temaMapa.titulo, nombreEs: temaMapa.nombreEs, ideaClave: temaMapa.ideaClave, ejemplos: temaMapa.ejemplos },
    nivel: p.nivel,
    vocabulario: p.vocabulario,
    cantidad: SE_PIDEN,
    sonidos,
    sonidosDelTema: temaMapa.sonidos.filter((id) => id in TIENE_EL_SONIDO),
    yaExisten: p.yaExisten ?? [],
  })
  try {
    const nuevos = await pedirControlado(deps.ia, { tipo: 'trabalenguas', contexto }, (d) => controlarTrabalenguas(d, p.yaExisten), relojDe(deps))
    return { estado: 'listo', trabalenguas: nuevos ?? [], intentos: previo.intentos + 1, guardar: true }
  } catch (error) {
    if (!(error instanceof ErrorIA)) throw error
    // Falló sin gastar (sin saldo, sin conexión): no cuenta. Si gastó, cuenta el intento: nunca más de dos por tema.
    if (!noGasto(error)) return { estado: 'listo', trabalenguas: [], intentos: previo.intentos + 1, guardar: true }
    await deps.devolverLlamada('trabalenguas')
    return { estado: 'error', motivo: error.motivo }
  }
}
