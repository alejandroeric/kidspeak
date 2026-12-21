import { z } from 'zod'
import type { EjercicioDeUnidad } from '../contenido/esquemas.ts'
import { ErrorIA, noGasto, type MotivoError } from '../ia/proveedor.ts'
import { extraerJson, type Dependencias } from './armar.ts'
import { normalizar, oracionDe, palabraNoApta, pistaRegalaRespuesta } from './controles.ts'

// Una ayuda más para "¿No entendí?" cuando se agotaron las preparadas. La pide el modelo rápido;
// el código controla que no regale la respuesta, que no repita el ejercicio y que sea apta.

const AYUDA = z.object({
  texto: z.string().trim().min(10).max(320),
  ejemplo: z.object({ en: z.string().trim().min(3).max(120), es: z.string().trim().min(3).max(160), clave: z.array(z.string()).default([]) }).optional(),
})
export type AyudaNueva = z.infer<typeof AYUDA>

export type ResultadoAyuda = { estado: 'lista'; ayuda: AyudaNueva } | { estado: 'tope' } | { estado: 'sin-ayuda' } | { estado: 'error'; motivo: MotivoError }

export function controlarAyuda(datos: unknown, ejercicio: EjercicioDeUnidad): { ok: true; valor: AyudaNueva } | { ok: false; problemas: string[] } {
  const r = AYUDA.safeParse(datos)
  if (!r.success) return { ok: false, problemas: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }
  const ayuda = r.data
  const problemas: string[] = []
  const textos = [ayuda.texto, ayuda.ejemplo?.en ?? '', ayuda.ejemplo?.es ?? '']
  if (textos.some((t) => pistaRegalaRespuesta({ ...ejercicio, pista: t }))) problemas.push('La ayuda dice la respuesta: tiene que orientar sin decirla.')
  if (ayuda.ejemplo && normalizar(ayuda.ejemplo.en) === normalizar(oracionDe(ejercicio))) problemas.push('El ejemplo es el mismo ejercicio resuelto: usá otro parecido.')
  const noApta = palabraNoApta(textos)
  if (noApta) problemas.push(`Usa "${noApta}", que no es apta para chicos.`)
  return problemas.length ? { ok: false, problemas } : { ok: true, valor: ayuda }
}

export async function ayudaNueva(
  pedido: { ejercicio: EjercicioDeUnidad; ayudasDadas: string[] },
  deps: Dependencias,
): Promise<ResultadoAyuda> {
  const clave = await deps.hash(`ayuda-nueva|v1|${JSON.stringify(pedido.ejercicio)}|${pedido.ayudasDadas.length}`)
  const guardada = await deps.cache.leer(clave)
  if (guardada) return { estado: 'lista', ayuda: guardada as AyudaNueva }
  if (!(await deps.sumarLlamada('ayuda'))) return { estado: 'tope' }

  // Sin la respuesta: solo la consigna, la traducción y lo que ya se le dijo.
  const e = pedido.ejercicio
  const consigna = e.tipo === 'completar' ? e.oracion : e.tipo === 'ordenar' ? `Ordenar: ${e.bloques.map((b) => b.texto).sort().join(' / ')}` : `Encontrar el error en: ${e.palabras.join(' ')}${e.cierre}`
  const contexto = JSON.stringify({ tipo: e.tipo, consigna, traduccion: e.traduccion, ayudasQueYaLeDiste: [e.pista, ...(e.pistaEjemplo ? [`${e.pistaEjemplo.en} (${e.pistaEjemplo.es}) ${e.pistaEjemplo.nota}`] : []), ...pedido.ayudasDadas] })

  try {
    let correccion: { anterior: string; problemas: string[] } | undefined
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      const { texto } = await deps.ia.generar({ tipo: 'ayuda-nueva', contexto, correccion })
      const datos = extraerJson(texto)
      const r = datos === null ? { ok: false as const, problemas: ['La respuesta no es un objeto JSON válido.'] } : controlarAyuda(datos, e)
      if (r.ok) {
        await deps.cache.guardar(clave, 'ayuda-nueva', r.valor)
        return { estado: 'lista', ayuda: r.valor }
      }
      correccion = { anterior: texto.slice(0, 4000), problemas: r.problemas }
    }
    return { estado: 'sin-ayuda' }
  } catch (error) {
    if (noGasto(error)) await deps.devolverLlamada('ayuda')
    if (error instanceof ErrorIA) return { estado: 'error', motivo: error.motivo }
    throw error
  }
}
