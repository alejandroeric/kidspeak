import { z } from 'zod'
import { INTENTOS_EXTRA, UNIDAD, type CuentoDeUnidad, type EjercicioDeUnidad, type MaterialExtra } from '../contenido/esquemas.ts'
import { MAPA, type TemaMapa } from '../curriculo/index.ts'
import { ErrorIA, noGasto, type MotivoError } from '../ia/proveedor.ts'
import { oracionesDelTexto, pedidoConTeoria, pedirControlado, relojDe, type Dependencias } from './armar.ts'
import { controlarEjercicios, controlarPreguntas, oracionDe } from './controles.ts'

// Material nuevo para repasar un tema ya terminado: otros ejercicios y otras preguntas del mismo cuento.
// Se pide una sola vez por tema y queda guardado; la app lo va rotando sin volver a llamar a la IA.
//
//   - Pasa por los mismos controles que una unidad, y además no puede repetir lo que ya practicó.
//   - Los ejercicios y las preguntas se piden a la vez. Si una parte no sale, se guarda la otra y la que falta
//     se vuelve a pedir otro día, hasta INTENTOS_EXTRA: después el tema sigue con lo que tenga.

/** De qué tema se pide: su teoría, los ejercicios que ya tiene y su cuento. */
export const BASE_EXTRA = UNIDAD.pick({ tema: true, ejercicios: true, cuento: true })
export type BaseExtra = z.infer<typeof BASE_EXTRA>

export type PedidoExtra = {
  base: BaseExtra
  /** Lo que se leyó de la tarea, si es un tema cargado: tampoco se puede copiar. */
  textoExtraido?: string
  /** Palabras de la tarea, si es un tema cargado. */
  vocabulario?: string[]
  /** Distingue los ids de los ejercicios nuevos de los de cualquier otro tema o tarea. */
  marca: string
  /** Lo que ya se guardó de este tema. */
  previo?: { material: MaterialExtra; intentos: number } | null
}

export type ResultadoExtra =
  /** guardar: hay que guardar el material y los intentos (la IA trabajó). */
  | { estado: 'listo'; material: MaterialExtra; intentos: number; guardar: boolean }
  | { estado: 'tope' }
  | { estado: 'tema-desconocido' }
  | { estado: 'error'; motivo: MotivoError }

type Parte<T> = { valor: T | null } | { error: ErrorIA }
const intentar = <T>(pedido: Promise<T | null>): Promise<Parte<T>> =>
  pedido.then(
    (valor) => ({ valor }),
    (error) => {
      if (error instanceof ErrorIA) return { error }
      throw error
    },
  )

/** El cuento como lo ve la IA: las oraciones con su número, que es lo que cita cada pregunta. */
const cuentoParaPreguntar = (c: CuentoDeUnidad) => ({
  cuento: { titulo: c.titulo, oraciones: c.oraciones.map((o, numero) => ({ numero, en: o.en, es: o.es })) },
  preguntasQueYaExisten: c.preguntas.map((p) => (p.tipo === 'opciones' ? p.pregunta : p.afirmacion)),
})

export async function materialExtra(p: PedidoExtra, deps: Dependencias, mapa: TemaMapa[] = MAPA): Promise<ResultadoExtra> {
  const { tema, ejercicios, cuento } = p.base
  const temaMapa = mapa.find((t) => t.id === tema.id)
  if (!temaMapa) return { estado: 'tema-desconocido' }

  const previo = p.previo ?? { material: { ejercicios: [], preguntas: [] }, intentos: 0 }
  const faltanEjercicios = previo.material.ejercicios.length === 0
  const cuentoSinPreguntas = previo.material.preguntas.length === 0 ? cuento : undefined
  if ((!faltanEjercicios && !cuentoSinPreguntas) || previo.intentos >= INTENTOS_EXTRA) return { estado: 'listo', ...previo, guardar: false }

  if (!(await deps.sumarLlamada('material'))) return { estado: 'tope' }

  const reloj = relojDe(deps)
  const deLaTarea = oracionesDelTexto(p.textoExtraido ?? '')
  const yaUsadas = [...ejercicios.map(oracionDe), ...(cuento?.oraciones.map((o) => o.en) ?? [])]
  const tarea = { vocabulario: p.vocabulario ?? [], consignas: [], oraciones: deLaTarea }
  const pedido = pedidoConTeoria(temaMapa, tema.nivel, tarea, tema)

  const [nuevos, preguntas] = await Promise.all([
    intentar(
      faltanEjercicios
        ? pedirControlado(
            deps.ia,
            { tipo: 'armar-ejercicios', contexto: JSON.stringify({ ...pedido, oracionesQueYaPracticoYNoPodesRepetir: yaUsadas }) },
            (datos) =>
              controlarEjercicios(datos, tema, {
                mapa,
                temaEsperado: tema.id,
                oracionesDeLaTarea: deLaTarea,
                nivelEsperado: tema.nivel,
                vocabularioDeLaTarea: p.vocabulario,
                yaUsadas,
              }),
            reloj,
          )
        : Promise.resolve(null),
    ),
    intentar(
      cuentoSinPreguntas
        ? pedirControlado(
            deps.ia,
            { tipo: 'preguntas-cuento', contexto: JSON.stringify({ tema: pedido.tema, ...cuentoParaPreguntar(cuentoSinPreguntas) }) },
            (datos) => controlarPreguntas(datos, cuentoSinPreguntas),
            reloj,
          )
        : Promise.resolve(null),
    ),
  ])

  // Todo lo que se pidió falló sin gastar (sin saldo, sin conexión): no cuenta ni para el día ni para el tema.
  const pedidas: Parte<unknown>[] = [...(faltanEjercicios ? [nuevos] : []), ...(cuentoSinPreguntas ? [preguntas] : [])]
  const errores = pedidas.flatMap((r) => ('error' in r ? [r.error] : []))
  if (errores.length === pedidas.length && errores.every(noGasto)) {
    await deps.devolverLlamada('material')
    return { estado: 'error', motivo: errores[0].motivo }
  }

  const material: MaterialExtra = {
    ejercicios: 'valor' in nuevos && nuevos.valor ? conIdPropio(nuevos.valor, p.marca) : previo.material.ejercicios,
    preguntas: 'valor' in preguntas && preguntas.valor ? preguntas.valor : previo.material.preguntas,
  }
  return { estado: 'listo', material, intentos: previo.intentos + 1, guardar: true }
}

/** Los ids los pone el código: la IA podría repetir los de otra tanda, y el cuaderno busca los ejercicios por id. */
const conIdPropio = (lista: EjercicioDeUnidad[], marca: string) => lista.map((e, i) => ({ ...e, id: `extra-${marca}-${i + 1}` }))
