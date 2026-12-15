import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { ProveedorFalso, type PedidoIA } from '../ia/proveedor.ts'
import { armarUnidad, extraerJson, type Dependencias } from './armar.ts'
import { unidadDePrueba } from './deprueba.ts'

// "there-is" no está preparado: la IA tiene que armar la unidad. Se usa la de prueba de "can"
// pasada a ese tema (mismo nivel, preA1). El apodo de prueba es inventado.
const APODO = 'Pupi'

function unidadThereIs() {
  const u = unidadDePrueba()
  u.tema.id = 'there-is'
  u.tema.prerrequisitos = ['to-be']
  for (const e of u.ejercicios) e.tema = 'there-is'
  for (const e of u.estrategias) e.tema = 'there-is'
  return u
}

const lectura = (tema: string) =>
  JSON.stringify({
    tema,
    vocabulario: ['Dog', 'park', 'tree'],
    consignas: ['Completá con there is o there are.'],
    oraciones: ['There ___ a dog in the park.', 'penguins can swim very well.'],
    textoExtraido: `Complete: There ___ a dog in the park. ${APODO} has a tree.`,
  })

function armar(opciones: { respuestas?: NonNullable<ConstructorParameters<typeof ProveedorFalso>[0]>['respuestas']; tope?: number; fallar?: 'limite' } = {}) {
  const ia = new ProveedorFalso({ respuestas: opciones.respuestas, fallarCon: opciones.fallar })
  const cache = new Map<string, unknown>()
  let llamadas = 0
  const deps: Dependencias = {
    ia,
    cache: { leer: async (c) => cache.get(c) ?? null, guardar: async (c, _t, r) => void cache.set(c, r) },
    sumarLlamada: async () => ++llamadas <= (opciones.tope ?? 20),
    hash: async (t) => createHash('sha256').update(t).digest('hex'),
  }
  const carga = { imagenesBase64: ['FOTO'], texto: `Tarea de ${APODO}: there is / there are`, apodo: APODO }
  return { ia, cargas: () => llamadas, correr: () => armarUnidad(carga, deps) }
}

const tipos = (pedidos: PedidoIA[]) => pedidos.map((p) => p.tipo)

describe('armarUnidad', () => {
  it('si el tema está preparado, lo usa sin pedirle a la IA que arme nada', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('can') } })
    const r = await correr()
    expect(r).toMatchObject({ estado: 'lista', tema: 'can', nivel: 'preA1', origen: 'preparado' })
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea'])
  })

  it('si no está preparado, la IA arma la unidad y el código la controla', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('there-is'), 'armar-unidad': JSON.stringify(unidadThereIs()) } })
    const r = await correr()
    expect(r).toMatchObject({ estado: 'lista', tema: 'there-is', origen: 'generado', vocabulario: ['dog', 'park', 'tree'] })
    if (r.estado === 'lista') {
      expect(r.unidad?.tema.id).toBe('there-is')
      // El ejercicio que repite una oración de la tarea se descarta.
      expect(r.unidad?.ejercicios.map((e) => e.id)).not.toContain('cn-c1')
    }
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-unidad'])
    const contexto = JSON.parse((ia.pedidos[1] as { contexto: string }).contexto)
    expect(contexto.oracionesDeLaTareaQueNoPodesCopiar).toContain('There ___ a dog in the park.')
  })

  it('nunca manda ni guarda el apodo de la alumna', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('can') } })
    const r = await correr()
    expect(JSON.stringify(ia.pedidos)).not.toMatch(new RegExp(APODO, 'i'))
    expect(JSON.stringify(r)).not.toMatch(new RegExp(APODO, 'i'))
  })

  it('repetir la misma carga no llama a la IA ni cuenta para el tope', async () => {
    const { ia, correr, cargas } = armar({ respuestas: { 'leer-tarea': lectura('there-is'), 'armar-unidad': JSON.stringify(unidadThereIs()) } })
    const primera = await correr()
    const segunda = await correr()
    expect(segunda).toEqual(primera)
    expect(ia.pedidos).toHaveLength(2)
    expect(cargas()).toBe(1)
  })

  it('al llegar al tope responde "tope" sin llamar a la IA', async () => {
    const { ia, correr } = armar({ tope: 0 })
    expect(await correr()).toEqual({ estado: 'tope' })
    expect(ia.pedidos).toEqual([])
  })

  it('si tampoco pasa el reintento, no muestra nada sin controlar y sugiere un tema preparado', async () => {
    const mala = unidadThereIs()
    mala.tema.nivel = 'A2'
    const { ia, correr } = armar({
      respuestas: { 'leer-tarea': lectura('there-is'), 'armar-unidad': ['esto no es json', JSON.stringify(mala), JSON.stringify(unidadThereIs())] },
    })
    const r = await correr()
    expect(r).toEqual({ estado: 'sin-unidad', tema: 'there-is', temaPreparado: 'to-be' })
    const reintento = ia.pedidos[2] as { correccion?: { problemas: string[] } }
    expect(reintento.correccion?.problemas).toEqual(['La respuesta no es un objeto JSON válido.'])
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-unidad', 'armar-unidad'])
  })

  it('el reintento corregido se acepta', async () => {
    const mala = unidadThereIs()
    mala.tema.nivel = 'A2'
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('there-is'), 'armar-unidad': [JSON.stringify(mala), JSON.stringify(unidadThereIs())] } })
    expect(await correr()).toMatchObject({ estado: 'lista', origen: 'generado' })
    expect((ia.pedidos[2] as { correccion?: { problemas: string[] } }).correccion?.problemas.join(' ')).toMatch(/El nivel de "there-is" es preA1/)
  })

  it('si no es una tarea de inglés o el tema no está en el mapa, lo dice', async () => {
    const { correr } = armar({ respuestas: { 'leer-tarea': lectura('otro') } })
    expect(await correr()).toEqual({ estado: 'tema-desconocido' })
  })

  it('si la IA falla (por ejemplo, demasiados pedidos), devuelve el motivo sin romperse', async () => {
    const { correr } = armar({ fallar: 'limite' })
    expect(await correr()).toEqual({ estado: 'error', motivo: 'limite' })
  })
})

describe('extraerJson', () => {
  it('saca el JSON aunque venga envuelto en texto o en ```json', () => {
    expect(extraerJson('Acá va:\n```json\n{"a":1}\n```')).toEqual({ a: 1 })
    expect(extraerJson('nada')).toBeNull()
    expect(extraerJson('{roto')).toBeNull()
  })
})
