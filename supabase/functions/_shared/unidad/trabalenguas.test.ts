import { describe, expect, it } from 'vitest'
import { ProveedorFalso, type MotivoError } from '../ia/proveedor.ts'
import type { Dependencias } from './armar.ts'
import { armarTrabalenguas, controlarTrabalenguas, type PedidoTrabalenguas } from './trabalenguas.ts'

const t = (texto: string, sonido: string) => ({ texto, traduccion: 'Una traducción.', sonido })
const BUENOS = [
  t('She can wash six shiny shoes.', 'sh'),
  t('Five very big bears can jump.', 'v-b'),
  t('A happy hen can hop high.', 'h-aspirada'),
  t('Three thin things can think.', 'th-suave'),
  t('My mother and father are together.', 'th-sonora'),
  t('Six small spiders can swim.', 's-inicial'),
  t('Sheep sit on this big ship.', 'i-corta-larga'),
]
const json = (lista: unknown[]) => JSON.stringify({ trabalenguas: lista })

function preparar(
  respuesta: string | string[],
  { fallar, tope = 3, pedido }: { fallar?: MotivoError; tope?: number; pedido?: Partial<PedidoTrabalenguas> } = {},
) {
  const ia = new ProveedorFalso({ respuestas: { trabalenguas: respuesta }, fallarCon: fallar })
  let llamadas = 0
  const deps: Dependencias = {
    ia,
    cache: { leer: async () => null, guardar: async () => {} },
    sumarLlamada: async () => ++llamadas <= tope,
    devolverLlamada: async () => void llamadas--,
    hash: async (x) => x,
  }
  return { ia, llamadas: () => llamadas, correr: () => armarTrabalenguas({ tema: 'can', nivel: 'preA1', vocabulario: ['swim'], ...pedido }, deps) }
}

describe('controlarTrabalenguas', () => {
  it('acepta uno bueno de cada sonido y guarda 6 como mucho', () => {
    const r = controlarTrabalenguas({ trabalenguas: BUENOS })
    expect(r.ok && r.descartados).toEqual([])
    expect(r.ok && r.valor).toHaveLength(6)
  })

  it.each([
    ['el sonido no se repite', t('The cat can swim today.', 'sh')],
    ['la th suave no es la de this', t('This is their other brother.', 'th-suave')],
    ['repetir la misma palabra no cuenta', t('She and she and she can run.', 'sh')],
    ['un sonido que no sirve para esto', t('Cats jumped and played.', 'finales')],
    ['muy corto', t('She sells shells.', 'sh')],
    ['muy largo', t('She can wash six shiny shoes and six shiny shells at the big shop.', 'sh')],
    ['no apto', t('She can kill shiny fish shells.', 'sh')],
    ['repetido', BUENOS[0]],
  ])('descarta: %s', (_, malo) => {
    const r = controlarTrabalenguas({ trabalenguas: [...BUENOS.slice(0, 4), malo] })
    expect(r.ok && r.valor).toHaveLength(4)
    expect(r.ok && r.descartados).toHaveLength(1)
  })

  it('no repite los que ya tiene la app, y con menos de 4 no alcanza', () => {
    expect(controlarTrabalenguas({ trabalenguas: BUENOS.slice(0, 4) }, ['she can wash six shiny shoes'])).toMatchObject({ ok: false })
    expect(controlarTrabalenguas('nada')).toMatchObject({ ok: false })
  })
})

describe('armarTrabalenguas', () => {
  it('pide una vez, con los sonidos del tema que se pueden repetir, y queda para guardar', async () => {
    const { ia, correr } = preparar(json(BUENOS), { pedido: { tema: 'present-simple' } })
    expect(await correr()).toMatchObject({ estado: 'listo', intentos: 1, guardar: true, trabalenguas: { length: 6 } })
    const contexto = JSON.parse((ia.pedidos[0] as { contexto: string }).contexto)
    expect(contexto.sonidosDelTema).toEqual(['sh']) // "finales" no sirve para un trabalenguas
    expect(ia.pedidos).toHaveLength(1)
  })

  it('si vino mal, reintenta mostrándole los problemas; si tampoco sirve, cuenta el intento', async () => {
    const { ia, correr } = preparar([json(BUENOS.slice(0, 2)), json(BUENOS)])
    expect(await correr()).toMatchObject({ estado: 'listo', trabalenguas: { length: 6 } })
    expect(ia.pedidos[1]).toHaveProperty('correccion')
    expect(await preparar('{}').correr()).toMatchObject({ estado: 'listo', trabalenguas: [], intentos: 1, guardar: true })
  })

  it('no gasta si ya están, si ya se intentó dos veces, si llegó al tope o si el tema no existe', async () => {
    const guardados = preparar(json(BUENOS), { pedido: { previo: { trabalenguas: BUENOS, intentos: 1 } } })
    expect(await guardados.correr()).toMatchObject({ estado: 'listo', guardar: false })
    const agotado = preparar(json(BUENOS), { pedido: { previo: { trabalenguas: [], intentos: 2 } } })
    expect(await agotado.correr()).toMatchObject({ guardar: false })
    const tope = preparar(json(BUENOS), { tope: 0 })
    expect(await tope.correr()).toEqual({ estado: 'tope' })
    const raro = preparar(json(BUENOS), { pedido: { tema: 'no-existe' } })
    expect(await raro.correr()).toEqual({ estado: 'tema-desconocido' })
    for (const x of [guardados, agotado, tope, raro]) expect(x.ia.pedidos).toEqual([])
  })

  it('sin saldo no cuenta ni para el día ni para el tema', async () => {
    const { llamadas, correr } = preparar('', { fallar: 'sin-saldo' })
    expect(await correr()).toEqual({ estado: 'error', motivo: 'sin-saldo' })
    expect(llamadas()).toBe(0)
  })
})
