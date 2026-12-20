import type { EjercicioDeUnidad } from '@/contenido'
import type { ResultadoEjercicio } from '@/mision/mision'

// "Mi cuaderno de repaso": lo que le costó, en cajas Leitner. Todo lo calcula el código.
//  - Le costó un ejercicio (no lo acertó de entrada o usó pista): se anotan su estructura (la
//    parte del tema) y su palabra (lo que tenía que poner). Van a la caja 1.
//  - Cada caja se repasa a los días de INTERVALOS. En el repaso, acertar de entrada y sin pista
//    la sube de caja; si no, vuelve a la 1. Acertar en la última caja: la aprendió y sale.

export const INTERVALOS = [1, 3, 7, 14, 30] as const
export const ULTIMA_CAJA = INTERVALOS.length
/** Sin reloj, el entrenamiento tiene como mucho estos ejercicios (unos 3 minutos). */
export const EJERCICIOS_SIN_RELOJ = 6
/** Cuántas cosas para decir en voz alta entran en cada entrenamiento. */
export const PARA_DECIR = 2

export type ItemCuaderno = {
  /** perfil|tipo|clave: igual en todas las compus, para no duplicar lo mismo. */
  id: string
  perfilId: string
  tipo: 'estructura' | 'palabra'
  tema: string
  /** Estructura: el id de la parte del tema. Palabra: la palabra, en minúsculas. */
  clave: string
  caja: number
  /** AAAA-MM-DD: desde ese día toca repasarla. */
  proximo: string
  aprendido: boolean
  /** El ejercicio donde le costó: si hay otro que sirva, no se repite ese. */
  ultimoEjercicio: string
  /** ISO 8601. Entre dos compus, gana el cambio más reciente. */
  actualizadoEn: string
}

/** La fecha de hoy en la compu, como AAAA-MM-DD (no en UTC: el día de ella). */
export function fechaLocal(d = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10)
}

/** Lo que tenía que poner. En "ordenar" es la oración entera: ahí solo cuenta la estructura. */
export function palabraDe(e: EjercicioDeUnidad): string | undefined {
  if (e.tipo === 'completar') return e.respuestas[0].toLowerCase()
  if (e.tipo === 'encontrar-error') return e.correccion.toLowerCase()
}

/** Lo que entrena un ejercicio: su estructura y, si tiene, su palabra. */
function clavesDe(e: EjercicioDeUnidad): { tipo: ItemCuaderno['tipo']; clave: string }[] {
  const palabra = palabraDe(e)
  return [{ tipo: 'estructura', clave: e.parte }, ...(palabra ? [{ tipo: 'palabra' as const, clave: palabra }] : [])]
}

export const idDe = (perfilId: string, tipo: string, tema: string, clave: string) => `${perfilId}|${tipo}|${tema}:${clave}`

export const leCostoEjercicio = (r: ResultadoEjercicio) => !r.aciertoPrimerIntento || r.pistasUsadas > 0

/**
 * Le costó un ejercicio en la Misión: anota (o vuelve a la caja 1) su estructura y su palabra.
 * Devuelve solo los ítems que cambiaron.
 */
export function anotar(items: readonly ItemCuaderno[], e: EjercicioDeUnidad, perfilId: string, ahora = new Date()): ItemCuaderno[] {
  return clavesDe(e).map(({ tipo, clave }) => {
    const id = idDe(perfilId, tipo, e.tema, clave)
    return aLaCajaUno(items.find((i) => i.id === id) ?? { id, perfilId, tipo, tema: e.tema, clave }, e.id, ahora)
  })
}

/**
 * Lo que le cuesta decir se guarda como una "palabra" de este tema. No hay ejercicios con él: en el
 * cuaderno se repasa diciéndolo en voz alta. La clave es la palabra; en un trabalenguas, su id.
 */
export const TEMA_PRONUNCIACION = 'pronunciacion'

export function anotarPronunciacion(clave: string, practicaId: string, perfilId: string, ahora = new Date()): ItemCuaderno {
  const item = { perfilId, tipo: 'palabra' as const, tema: TEMA_PRONUNCIACION, clave }
  return aLaCajaUno({ ...item, id: idDe(perfilId, item.tipo, item.tema, clave) }, practicaId, ahora)
}

type Anotable = Pick<ItemCuaderno, 'id' | 'perfilId' | 'tipo' | 'tema' | 'clave'>

function aLaCajaUno(item: Anotable, ultimoEjercicio: string, ahora: Date): ItemCuaderno {
  return {
    ...item,
    caja: 1,
    proximo: sumarDias(fechaLocal(ahora), INTERVALOS[0]),
    aprendido: false,
    ultimoEjercicio,
    actualizadoEn: ahora.toISOString(),
  }
}

/** Resultado del repaso de un ítem: acertar de entrada y sin pista lo sube; si no, a la caja 1. */
export function repasar(item: ItemCuaderno, bien: boolean, ejercicioId: string, ahora = new Date()): ItemCuaderno {
  const hoy = fechaLocal(ahora)
  const base = { ...item, ultimoEjercicio: ejercicioId, actualizadoEn: ahora.toISOString() }
  if (!bien) return { ...base, caja: 1, proximo: sumarDias(hoy, INTERVALOS[0]) }
  if (item.caja >= ULTIMA_CAJA) return { ...base, aprendido: true }
  return { ...base, caja: item.caja + 1, proximo: sumarDias(hoy, INTERVALOS[item.caja]) }
}

export const tocanHoy = (items: readonly ItemCuaderno[], hoy = fechaLocal()) => items.filter((i) => !i.aprendido && i.proximo <= hoy)

/** ¿Este ejercicio sirve para repasar este ítem? */
const entrena = (e: EjercicioDeUnidad, i: ItemCuaderno) => e.tema === i.tema && clavesDe(e).some((c) => c.tipo === i.tipo && c.clave === i.clave)

/**
 * Arma el entrenamiento: un ejercicio por ítem que toca, sin repetir, y preferentemente no el
 * mismo donde le costó. Un ejercicio que entrena varios ítems a la vez los cubre a todos.
 * Los ítems sin ningún ejercicio en el banco (un tema que se borró) quedan afuera.
 */
export function elegirEjercicios(pendientes: readonly ItemCuaderno[], banco: readonly EjercicioDeUnidad[], maximo = Infinity): EjercicioDeUnidad[] {
  const elegidos: EjercicioDeUnidad[] = []
  const cubiertos = new Set<string>()
  for (const item of pendientes) {
    if (elegidos.length >= maximo) break
    if (cubiertos.has(item.id)) continue
    const opciones = banco.filter((e) => entrena(e, item) && !elegidos.includes(e))
    const e = opciones.find((x) => x.id !== item.ultimoEjercicio) ?? opciones[0]
    if (!e) continue
    elegidos.push(e)
    for (const otro of pendientes) if (entrena(e, otro)) cubiertos.add(otro.id)
  }
  return elegidos
}

/** Después de un ejercicio del entrenamiento: los ítems que tocaban hoy y que ese ejercicio entrena. */
export function repasarCon(pendientes: readonly ItemCuaderno[], e: EjercicioDeUnidad, r: ResultadoEjercicio, ahora = new Date()): ItemCuaderno[] {
  return pendientes.filter((i) => entrena(e, i)).map((i) => repasar(i, !leCostoEjercicio(r), e.id, ahora))
}
