import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { ProveedorFalso, type MotivoError, type PedidoIA } from '../ia/proveedor.ts'
import { armarUnidad, extraerJson, oracionesDelTexto, rearmarConNivel, type Dependencias, type ResultadoArmar } from './armar.ts'
import { respuestasDeUnidad, unidadDePrueba } from './deprueba.ts'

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
    situacion: 'los animales del parque',
  })

type Opciones = { respuestas?: NonNullable<ConstructorParameters<typeof ProveedorFalso>[0]>['respuestas']; tope?: number; fallar?: MotivoError }

function depsDePrueba(opciones: Opciones) {
  const ia = new ProveedorFalso({ respuestas: opciones.respuestas, fallarCon: opciones.fallar })
  const cache = new Map<string, unknown>()
  let llamadas = 0
  const tipos: string[] = []
  const deps: Dependencias = {
    ia,
    cache: { leer: async (c) => cache.get(c) ?? null, guardar: async (c, _t, r) => void cache.set(c, r) },
    sumarLlamada: async (tipo) => {
      tipos.push(tipo)
      return ++llamadas <= (opciones.tope ?? 20)
    },
    devolverLlamada: async () => void llamadas--,
    hash: async (t) => createHash('sha256').update(t).digest('hex'),
  }
  return { ia, deps, cargas: () => llamadas, tipos }
}

function armar(opciones: Opciones = {}) {
  const { ia, deps, cargas, tipos: topes } = depsDePrueba(opciones)
  const carga = { imagenesBase64: ['FOTO'], texto: `Tarea de ${APODO}: there is / there are`, apodo: APODO }
  return { ia, cargas, topes, correr: () => enDosTandas(() => armarUnidad(carga, deps)) }
}

/** Como la app: si la primera tanda (leer y la teoría) queda hecha, vuelve a pedir lo mismo para la segunda. */
async function enDosTandas(pedir: () => Promise<ResultadoArmar>): Promise<ResultadoArmar> {
  const r = await pedir()
  return r.estado === 'a-medias' ? pedir() : r
}

const tipos = (pedidos: PedidoIA[]) => pedidos.map((p) => p.tipo)

describe('armarUnidad', () => {
  it('también en un tema escrito a mano la IA arma la unidad desde la tarea (situación y vocabulario)', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('can'), ...respuestasDeUnidad(unidadDePrueba()) } })
    const r = await correr()
    expect(r).toMatchObject({ estado: 'lista', tema: 'can', nivel: 'preA1', origen: 'generado' })
    if (r.estado === 'lista') expect(r.unidad?.tema.id).toBe('can')
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-tema', 'armar-ejercicios', 'armar-cuento'])
    const contexto = JSON.parse((ia.pedidos[1] as { contexto: string }).contexto)
    expect(contexto.situacionDeLaTarea).toBe('los animales del parque')
    expect(contexto.vocabularioDeLaTarea).toEqual(['dog', 'park', 'tree'])
  })

  it('con el nivel elegido al cargar (Avanzado), la arma con ese nivel y la guarda aparte', async () => {
    const u = unidadThereIs()
    u.tema.nivel = 'B1'
    const { ia, deps } = depsDePrueba({ respuestas: { 'leer-tarea': lectura('there-is'), ...respuestasDeUnidad(u) } })
    const carga = { imagenesBase64: ['FOTO'], texto: 'there is / there are', apodo: APODO }
    const r = await enDosTandas(() => armarUnidad({ ...carga, nivel: 'B1' }, deps))
    expect(r).toMatchObject({ estado: 'lista', tema: 'there-is', nivel: 'B1', origen: 'generado' })
    expect(JSON.parse((ia.pedidos[1] as { contexto: string }).contexto).tema.nivel).toBe('B1')
    // La misma tarea "como viene" no reusa la de Avanzado: se arma de nuevo (y con el nivel del mapa no pasa el control).
    expect(await armarUnidad(carga, deps)).toMatchObject({ estado: 'sin-unidad' })
  })

  it('arma en dos tandas: primero lee y arma la teoría (cuenta una carga); después, ejercicios y cuento', async () => {
    const { ia, deps, cargas } = depsDePrueba({ respuestas: { 'leer-tarea': lectura('there-is'), ...respuestasDeUnidad(unidadThereIs()) } })
    const carga = { imagenesBase64: ['FOTO'], texto: 'there is / there are', apodo: APODO }
    expect(await armarUnidad(carga, deps)).toEqual({ estado: 'a-medias' })
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-tema'])
    expect(await armarUnidad(carga, deps)).toMatchObject({ estado: 'lista', origen: 'generado' })
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-tema', 'armar-ejercicios', 'armar-cuento'])
    expect(cargas()).toBe(1)
  })

  it('si la IA no logra armar un tema escrito a mano, usa ese contenido de respaldo (sin guardarlo en la caché)', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('can'), 'armar-tema': ['no es json', 'tampoco'] } })
    expect(await correr()).toMatchObject({ estado: 'lista', tema: 'can', origen: 'preparado' })
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-tema', 'armar-tema'])
    await correr()
    expect(tipos(ia.pedidos).filter((t) => t === 'leer-tarea')).toHaveLength(2)
  })

  it('si no está preparado, la IA arma la unidad y el código la controla', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('there-is'), ...respuestasDeUnidad(unidadThereIs()) } })
    const r = await correr()
    expect(r).toMatchObject({ estado: 'lista', tema: 'there-is', origen: 'generado', vocabulario: ['dog', 'park', 'tree'] })
    if (r.estado === 'lista') {
      expect(r.unidad?.tema.id).toBe('there-is')
      // El ejercicio que repite una oración de la tarea se descarta.
      expect(r.unidad?.ejercicios.map((e) => e.id)).not.toContain('cn-c1')
    }
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-tema', 'armar-ejercicios', 'armar-cuento'])
    const contexto = JSON.parse((ia.pedidos[1] as { contexto: string }).contexto)
    expect(contexto.oracionesDeLaTareaQueNoPodesCopiar).toContain('There ___ a dog in the park.')
  })

  it('si las oraciones no se alargan con la dificultad, pide mejorarlas una vez; si no mejora, usa las primeras', async () => {
    const buena = respuestasDeUnidad(unidadThereIs())
    const pareja = unidadThereIs()
    for (const e of pareja.ejercicios) e.dificultad = 4 - e.dificultad!
    const mala = respuestasDeUnidad(pareja)['armar-ejercicios']
    const dificultades = async (ejercicios: string[]) => {
      const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('there-is'), ...buena, 'armar-ejercicios': ejercicios } })
      const r = await correr()
      const pedidos = ia.pedidos.filter((p) => p.tipo === 'armar-ejercicios')
      expect(pedidos).toHaveLength(2)
      expect(JSON.stringify(pedidos[1])).toMatch(/no se alargan con la dificultad/)
      return r.estado === 'lista' ? r.unidad!.ejercicios.find((e) => e.id === 'cn-e2')!.dificultad : r.estado
    }
    const enLaBuena = unidadThereIs().ejercicios.find((e) => e.id === 'cn-e2')!.dificultad!
    expect(enLaBuena).toBe(3)
    expect(await dificultades([mala, buena['armar-ejercicios']])).toBe(enLaBuena)
    // La mejora no vino bien: no se pierde la tarea.
    expect(await dificultades([mala, 'no es json'])).toBe(4 - enLaBuena)
  })

  it('nunca manda ni guarda el apodo de la alumna', async () => {
    const { ia, correr } = armar({ respuestas: { 'leer-tarea': lectura('can') } })
    const r = await correr()
    expect(JSON.stringify(ia.pedidos)).not.toMatch(new RegExp(APODO, 'i'))
    expect(JSON.stringify(r)).not.toMatch(new RegExp(APODO, 'i'))
  })

  it('repetir la misma carga no llama a la IA ni cuenta para el tope', async () => {
    const { ia, correr, cargas, topes } = armar({
      respuestas: { 'leer-tarea': lectura('there-is'), ...respuestasDeUnidad(unidadThereIs()) },
    })
    const primera = await correr()
    const segunda = await correr()
    expect(segunda).toEqual(primera)
    expect(ia.pedidos).toHaveLength(4)
    expect(cargas()).toBe(1)
    // Cuenta para el tope de tareas, no para el de ayudas.
    expect(topes).toEqual(['tarea'])
  })

  it('si no queda tiempo para un paso, responde "tardo" en vez de cortarse a la mitad', async () => {
    const { ia, deps } = depsDePrueba({ respuestas: { 'leer-tarea': lectura('there-is'), ...respuestasDeUnidad(unidadThereIs()) } })
    // Cada vez que se mira el reloj pasan dos minutos: alcanza para leer, no para la teoría.
    let minutos = 0
    const r = await armarUnidad({ imagenesBase64: ['FOTO'], texto: 'there is', apodo: APODO }, { ...deps, ahora: () => minutos++ * 120_000 })
    expect(r).toEqual({ estado: 'tardo' })
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea'])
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
      respuestas: { 'leer-tarea': lectura('there-is'), 'armar-tema': ['esto no es json', respuestasDeUnidad(mala)['armar-tema']] },
    })
    const r = await correr()
    expect(r).toEqual({ estado: 'sin-unidad', tema: 'there-is', temaPreparado: 'to-be' })
    const reintento = ia.pedidos[2] as { correccion?: { problemas: string[] } }
    expect(reintento.correccion?.problemas).toEqual(['La respuesta no es un objeto JSON válido.'])
    expect(tipos(ia.pedidos)).toEqual(['leer-tarea', 'armar-tema', 'armar-tema'])
  })

  it('el reintento corregido se acepta', async () => {
    const mala = unidadThereIs()
    mala.tema.nivel = 'A2'
    const { ia, correr } = armar({
      respuestas: {
        'leer-tarea': lectura('there-is'),
        ...respuestasDeUnidad(unidadThereIs()),
        'armar-tema': [respuestasDeUnidad(mala)['armar-tema'], respuestasDeUnidad(unidadThereIs())['armar-tema']],
      },
    })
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

  it.each(['sin-saldo', 'limite', 'sin-conexion', 'otro'] as const)('si la IA no llegó a trabajar (%s), la carga no cuenta para el día', async (fallar) => {
    const { correr, cargas } = armar({ fallar })
    expect(await correr()).toEqual({ estado: 'error', motivo: fallar })
    expect(cargas()).toBe(0)
  })

  it('si la IA trabajó (tardó, o lo que hizo no sirvió), la carga cuenta: eso se paga', async () => {
    const tarde = armar({ fallar: 'tiempo' })
    expect(await tarde.correr()).toEqual({ estado: 'tardo' })
    expect(tarde.cargas()).toBe(1)
    const otroTema = armar({ respuestas: { 'leer-tarea': lectura('otro') } })
    await otroTema.correr()
    expect(otroTema.cargas()).toBe(1)
  })
})

// El adulto cambia el nivel de "there-is" (preA1 en el mapa) a A1.
function unidadThereIsA1() {
  const u = unidadThereIs()
  u.tema.nivel = 'A1'
  return u
}

function rearmar(opciones: Opciones & { nivel?: 'preA1' | 'A1' | 'A2' } = {}) {
  const { ia, deps, cargas } = depsDePrueba(opciones)
  const guardada = {
    tema: 'there-is',
    nivel: opciones.nivel ?? ('A1' as const),
    vocabulario: ['dog', 'park', 'tree'],
    textoExtraido: `Complete: There ___ a dog in the park.\n2. ${APODO} has a big tree.`,
    claveCache: 'c'.repeat(64),
    apodo: APODO,
  }
  return { ia, cargas, correr: () => enDosTandas(() => rearmarConNivel(guardada, deps)) }
}

describe('rearmarConNivel', () => {
  it('arma el mismo tema con el nivel nuevo, sin volver a leer la tarea', async () => {
    const { ia, correr } = rearmar({ respuestas: { ...respuestasDeUnidad(unidadThereIsA1()) } })
    const r = await correr()
    expect(r).toMatchObject({ estado: 'lista', tema: 'there-is', nivel: 'A1', origen: 'generado', claveCache: 'c'.repeat(64) })
    expect(tipos(ia.pedidos)).toEqual(['armar-tema', 'armar-ejercicios', 'armar-cuento'])
    const contexto = JSON.parse((ia.pedidos[0] as { contexto: string }).contexto)
    expect(contexto.tema.nivel).toBe('A1')
    expect(contexto.oracionesDeLaTareaQueNoPodesCopiar).toContain('There ___ a dog in the park.')
    expect(JSON.stringify(ia.pedidos)).not.toMatch(new RegExp(APODO, 'i'))
  })

  it('si la IA la arma con el nivel del mapa en vez del elegido, no la acepta', async () => {
    const { ia, correr } = rearmar({ respuestas: { ...respuestasDeUnidad(unidadThereIs()) } })
    expect(await correr()).toMatchObject({ estado: 'sin-unidad', tema: 'there-is' })
    expect(tipos(ia.pedidos)).toEqual(['armar-tema', 'armar-tema'])
    expect(JSON.stringify(ia.pedidos[1])).toContain('es A1, no preA1')
  })

  it('ningún ejercicio queda por encima del nivel elegido', async () => {
    const u = unidadThereIs()
    for (const tipo of ['completar', 'ordenar', 'encontrar-error']) {
      const e = u.ejercicios.find((x) => x.tipo === tipo)
      if (e) e.nivel = 'A1'
    }
    const { correr } = rearmar({ nivel: 'preA1', respuestas: { ...respuestasDeUnidad(u) } })
    const r = await correr()
    expect(r.estado).toBe('lista')
    if (r.estado === 'lista') expect(r.unidad?.ejercicios.every((e) => e.nivel === 'preA1')).toBe(true)
  })

  it('repetir el mismo cambio no llama a la IA; al llegar al tope responde "tope"', async () => {
    const { ia, correr, cargas } = rearmar({ respuestas: { ...respuestasDeUnidad(unidadThereIsA1()) } })
    await correr()
    await correr()
    expect(ia.pedidos).toHaveLength(3)
    expect(cargas()).toBe(1)

    const sinCupo = rearmar({ tope: 0 })
    expect(await sinCupo.correr()).toEqual({ estado: 'tope' })
    expect(sinCupo.ia.pedidos).toHaveLength(0)
  })
})

describe('oracionesDelTexto', () => {
  it('separa por renglón y por punto, y saca la numeración', () => {
    expect(oracionesDelTexto('Complete: There ___ a cat.\n1. ___ three books here. Look at me')).toEqual([
      'There ___ a cat.',
      '___ three books here.',
      'Look at me',
    ])
  })
})

describe('extraerJson', () => {
  it('saca el JSON aunque venga envuelto en texto o en ```json', () => {
    expect(extraerJson('Acá va:\n```json\n{"a":1}\n```')).toEqual({ a: 1 })
    expect(extraerJson('nada')).toBeNull()
    expect(extraerJson('{roto')).toBeNull()
  })
})
