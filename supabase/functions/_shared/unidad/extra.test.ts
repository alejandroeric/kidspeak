import { describe, expect, it } from 'vitest'
import { MATERIAL_EXTRA, type CuentoDeUnidad, type MaterialExtra, type PreguntaCuento } from '../contenido/esquemas.ts'
import { ProveedorFalso, type MotivoError, type PedidoIA } from '../ia/proveedor.ts'
import type { Dependencias } from './armar.ts'
import { oracionDe } from './controles.ts'
import { unidadDePrueba } from './deprueba.ts'
import { BASE_EXTRA, materialExtra, type PedidoExtra } from './extra.ts'

const u = unidadDePrueba()
const base = BASE_EXTRA.parse(u)
const cuento = u.cuento!

/** Los ejercicios de "can" con otras palabras, como si la IA hubiera escrito unos nuevos. */
function ejerciciosNuevos() {
  return unidadDePrueba().ejercicios.map((e) => {
    if (e.tipo === 'completar') return { ...e, oracion: `Today ${e.oracion}`, opciones: e.opciones }
    if (e.tipo === 'ordenar') return { ...e, bloques: [{ texto: 'Today', funcion: 'complemento' as const }, ...e.bloques].slice(0, 7) }
    return { ...e, palabras: ['Today', ...e.palabras], indiceError: e.indiceError + 1 }
  })
}

/** 9 de opciones y 6 de verdadero o falso; la respuesta sale de la oración que citan. */
function preguntasNuevas(c: CuentoDeUnidad = cuento): PreguntaCuento[] {
  const larga = (en: string) => en.match(/[A-Za-z]{4,}/g)![0]
  const n = (i: number) => i % c.oraciones.length
  return [
    ...Array.from({ length: 9 }, (_, i) => ({
      tipo: 'opciones' as const,
      pregunta: `New question number ${i}?`,
      preguntaEs: `¿Pregunta nueva número ${i}?`,
      opciones: ['Purple', larga(c.oraciones[n(i)].en), 'Seventeen'],
      correcta: 1,
      oracion: n(i),
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      tipo: 'vf' as const,
      afirmacion: `New statement number ${i}.`,
      afirmacionEs: `Afirmación nueva número ${i}.`,
      verdadera: i % 2 === 0,
      oracion: n(i),
    })),
  ]
}

const comoTexto = (clave: string, lista: unknown[]) => JSON.stringify({ [clave]: lista })
const BUENAS = { 'armar-ejercicios': comoTexto('ejercicios', ejerciciosNuevos()), 'preguntas-cuento': comoTexto('preguntas', preguntasNuevas()) }

type Opciones = {
  respuestas?: Partial<Record<PedidoIA['tipo'], string | string[]>>
  fallar?: MotivoError
  tope?: number
  pedido?: Partial<PedidoExtra>
}
function preparar({ respuestas = BUENAS, fallar, tope = 2, pedido }: Opciones = {}) {
  const ia = new ProveedorFalso({ respuestas, fallarCon: fallar })
  let llamadas = 0
  const topes: string[] = []
  const deps: Dependencias = {
    ia,
    cache: { leer: async () => null, guardar: async () => {} },
    sumarLlamada: async (tipo) => {
      topes.push(tipo)
      return ++llamadas <= tope
    },
    devolverLlamada: async () => void llamadas--,
    hash: async (t) => t,
  }
  return { ia, topes, cargas: () => llamadas, correr: () => materialExtra({ base, marca: 'can', ...pedido }, deps) }
}
const tipos = (ia: ProveedorFalso) => ia.pedidos.map((p) => p.tipo)
const contextoDe = (ia: ProveedorFalso, tipo: string) => JSON.parse((ia.pedidos.find((p) => p.tipo === tipo) as { contexto: string }).contexto)

describe('materialExtra', () => {
  it('pide a la vez ejercicios y preguntas, y devuelve todo controlado y listo para guardar', async () => {
    const { ia, topes, correr } = preparar()
    const r = await correr()
    expect(tipos(ia).toSorted()).toEqual(['armar-ejercicios', 'preguntas-cuento'])
    expect(topes).toEqual(['material'])
    if (r.estado !== 'listo') throw new Error(r.estado)
    expect(r).toMatchObject({ intentos: 1, guardar: true })
    expect(r.material.ejercicios).toHaveLength(9)
    expect(r.material.preguntas.map((t) => t.map((p) => p.tipo))).toEqual(Array(3).fill(['opciones', 'opciones', 'opciones', 'vf', 'vf']))
    // Sigue valiendo después de guardarlo y volver a leerlo.
    expect(MATERIAL_EXTRA.safeParse(JSON.parse(JSON.stringify(r.material))).success).toBe(true)
  })

  it('los ids nuevos no chocan con los que ya tiene el tema', async () => {
    const r = await preparar({ pedido: { marca: '1a2b3c4d' } }).correr()
    if (r.estado !== 'listo') throw new Error(r.estado)
    const ids = r.material.ejercicios.map((e) => e.id)
    expect(ids[0]).toBe('extra-1a2b3c4d-1')
    expect(new Set([...ids, ...base.ejercicios.map((e) => e.id)]).size).toBe(ids.length + base.ejercicios.length)
  })

  it('le muestra a la IA lo que ya practicó y el cuento con sus oraciones numeradas', async () => {
    const { ia, correr } = preparar({ pedido: { textoExtraido: 'There is a dog in the park.', vocabulario: ['dog'] } })
    await correr()
    const ejercicios = contextoDe(ia, 'armar-ejercicios')
    expect(ejercicios.oracionesQueYaPracticoYNoPodesRepetir).toContain(oracionDe(base.ejercicios[0]))
    expect(ejercicios.oracionesDeLaTareaQueNoPodesCopiar).toEqual(['There is a dog in the park.'])
    const preguntas = contextoDe(ia, 'preguntas-cuento')
    expect(preguntas.cuento.oraciones[2]).toMatchObject({ numero: 2, en: cuento.oraciones[2].en })
    expect(preguntas.preguntasQueYaExisten).toHaveLength(5)
  })

  it('si la IA devuelve los mismos ejercicios, los descarta y se lo dice en el reintento', async () => {
    const repetidos = comoTexto('ejercicios', base.ejercicios)
    const { ia, correr } = preparar({ respuestas: { ...BUENAS, 'armar-ejercicios': [repetidos, BUENAS['armar-ejercicios']] } })
    const r = await correr()
    if (r.estado !== 'listo') throw new Error(r.estado)
    expect(r.material.ejercicios).toHaveLength(9)
    const segundo = ia.pedidos.filter((p) => p.tipo === 'armar-ejercicios')[1] as { correccion: { problemas: string[] } }
    expect(segundo.correccion.problemas.join(' ')).toMatch(/ya practicó/)
  })

  it('descarta las preguntas repetidas o con una respuesta que no está en el cuento', async () => {
    const lista = preguntasNuevas()
    const primera = lista[0] as Extract<PreguntaCuento, { tipo: 'opciones' }>
    lista[0] = cuento.preguntas[0]
    lista[1] = { ...primera, pregunta: 'Another one?', opciones: ['Purple', 'Elephant', 'Seventeen'] }
    lista[2] = { ...primera, oracion: 99 }
    lista[10] = lista[9]
    const { correr } = preparar({ respuestas: { ...BUENAS, 'preguntas-cuento': comoTexto('preguntas', lista) } })
    const r = await correr()
    if (r.estado !== 'listo') throw new Error(r.estado)
    // Quedan 6 de opciones y 5 de verdadero o falso: dos tandas.
    expect(r.material.preguntas).toHaveLength(2)
    const textos = r.material.preguntas.flat().map((p) => (p.tipo === 'opciones' ? p.pregunta : p.afirmacion))
    expect(new Set(textos).size).toBe(10)
    expect(textos).not.toContain('Another one?')
  })

  it('si una parte no sale, guarda la otra; la próxima vez pide solo la que falta', async () => {
    const primera = await preparar({ respuestas: { ...BUENAS, 'preguntas-cuento': '{}' } }).correr()
    if (primera.estado !== 'listo') throw new Error(primera.estado)
    expect(primera).toMatchObject({ guardar: true, intentos: 1, material: { preguntas: [] } })
    const { ia, correr } = preparar({ pedido: { previo: primera } })
    const segunda = await correr()
    expect(tipos(ia)).toEqual(['preguntas-cuento'])
    if (segunda.estado !== 'listo') throw new Error(segunda.estado)
    expect(segunda.material.ejercicios).toEqual(primera.material.ejercicios)
    expect(segunda.material.preguntas).toHaveLength(3)
  })

  it('con todo guardado, o después de 2 intentos, no llama a la IA ni cuenta para el tope', async () => {
    const lleno: MaterialExtra = { ejercicios: base.ejercicios, preguntas: [cuento.preguntas] }
    for (const previo of [
      { material: lleno, intentos: 1 },
      { material: { ejercicios: [], preguntas: [] }, intentos: 2 },
    ]) {
      const { ia, topes, correr } = preparar({ pedido: { previo } })
      expect(await correr()).toEqual({ estado: 'listo', ...previo, guardar: false })
      expect([ia.pedidos, topes]).toEqual([[], []])
    }
  })

  it('un tema sin cuento pide solo ejercicios', async () => {
    const { ia, correr } = preparar({ pedido: { base: { ...base, cuento: undefined } } })
    expect((await correr()).estado).toBe('listo')
    expect(tipos(ia)).toEqual(['armar-ejercicios'])
  })

  it('sin saldo no cuenta el intento; si tardó, sí (la IA trabajó)', async () => {
    const sinSaldo = preparar({ fallar: 'sin-saldo' })
    expect(await sinSaldo.correr()).toEqual({ estado: 'error', motivo: 'sin-saldo' })
    expect(sinSaldo.cargas()).toBe(0)
    const tardo = preparar({ fallar: 'tiempo' })
    expect(await tardo.correr()).toMatchObject({ estado: 'listo', intentos: 1, guardar: true, material: { ejercicios: [], preguntas: [] } })
    expect(tardo.cargas()).toBe(1)
  })

  it('pasado el tope del día no llama a la IA', async () => {
    const { ia, correr } = preparar({ tope: 0 })
    expect(await correr()).toEqual({ estado: 'tope' })
    expect(ia.pedidos).toEqual([])
  })
})
