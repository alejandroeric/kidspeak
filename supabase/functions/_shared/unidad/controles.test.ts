import { describe, expect, it } from 'vitest'
import { MAPA } from '../curriculo/index.ts'
import cuentos from '../../../../content/cuentos.json' with { type: 'json' }
import { controlarCuento, controlarEjercicios, controlarUnidad, copiaDeLaTarea, pistaRegalaRespuesta } from './controles.ts'
import { cuentoDePrueba, unidadDePrueba } from './deprueba.ts'

const ctx: { mapa: typeof MAPA; temaEsperado: string; oracionesDeLaTarea: string[]; vocabularioDeLaTarea?: string[] } = {
  mapa: MAPA,
  temaEsperado: 'can',
  oracionesDeLaTarea: [],
}

function problemasDe(datos: unknown, contexto = ctx): string[] {
  const r = controlarUnidad(datos, contexto)
  return r.ok ? [] : r.problemas
}

describe('las pistas en dos escalones', () => {
  /** Descarta un ejercicio con la pista rota y devuelve el motivo. */
  function motivo(romper: (e: ReturnType<typeof unidadDePrueba>['ejercicios'][number]) => void): string {
    const u = unidadDePrueba()
    const e = u.ejercicios[0]
    romper(e)
    const r = controlarEjercicios({ ejercicios: u.ejercicios }, u.tema, ctx)
    return (r.ok ? r.descartados : r.problemas).find((d) => d.includes(`${e.id}: `)) ?? ''
  }

  it('las pistas escritas a mano de "can" pasan todos los controles', () => {
    const u = unidadDePrueba()
    const r = controlarEjercicios({ ejercicios: u.ejercicios }, u.tema, ctx)
    expect(r.ok && r.descartados).toEqual([])
  })

  it('descarta la pista sin ejemplo, con "...", con palabras de gramática o con el ejemplo igual al ejercicio', () => {
    expect(motivo((e) => delete e.pistaEjemplo)).toMatch(/falta el ejemplo de la pista/)
    expect(motivo((e) => (e.pista = 'Fijate quién lo hace y pensá...'))).toMatch(/termina en "\.\.\."/)
    expect(motivo((e) => (e.pistaEjemplo!.nota = 'Con varios, el verbo to be cambia.'))).toMatch(/"to be"/)
    expect(motivo((e) => (e.pista = 'Mirá el sujeto de la oración.'))).toMatch(/"sujeto"/)
    expect(motivo((e) => (e.pistaEjemplo!.en = 'Penguins can swim very well.'))).toMatch(/la misma oración del ejercicio/)
    expect(motivo((e) => (e.pistaEjemplo!.en = 'Birds can ___ very high.'))).toMatch(/tiene un hueco/)
  })

  it('el ejemplo sí puede tener la palabra de la respuesta, en otra oración', () => {
    expect(motivo((e) => (e.pistaEjemplo!.en = 'Fish can swim in the river.'))).toBe('')
  })

  it('el ejemplo no puede copiar una oración de la tarea', () => {
    const u = unidadDePrueba()
    const e = u.ejercicios[0]
    const r = controlarEjercicios({ ejercicios: u.ejercicios }, u.tema, { ...ctx, oracionesDeLaTarea: [e.pistaEjemplo!.en] })
    expect(r.ok && r.descartados).toContain(`${e.id}: copia una oración de la tarea`)
  })
})

describe('las tres dificultades', () => {
  const controlar = (u: ReturnType<typeof unidadDePrueba>) => controlarEjercicios({ ejercicios: u.ejercicios }, u.tema, ctx)

  it('ordena los ejercicios de más fácil a más difícil, aunque la IA los mande mezclados', () => {
    const u = unidadDePrueba()
    u.ejercicios.sort((a, b) => b.dificultad! - a.dificultad!)
    const r = controlar(u)
    expect(r.ok && r.valor.map((e) => e.dificultad)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3])
    expect(r.ok && r.mejorable).toBeUndefined()
  })

  it('si las oraciones no se alargan, sirve pero pide mejorarlas', () => {
    const u = unidadDePrueba()
    for (const e of u.ejercicios) e.dificultad = 4 - e.dificultad!
    const r = controlar(u)
    expect(r.ok && r.mejorable?.[0]).toMatch(/no se alargan con la dificultad/)
    for (const e of u.ejercicios) e.dificultad = 1
    const iguales = controlar(u)
    expect(iguales.ok && iguales.mejorable?.[0]).toMatch(/las tres dificultades/)
  })

  it('descarta el ejercicio sin dificultad', () => {
    const u = unidadDePrueba()
    delete u.ejercicios[0].dificultad
    const r = controlar(u)
    expect(r.ok && r.descartados).toEqual([`${u.ejercicios[0].id}: falta la dificultad (1, 2 o 3)`])
  })
})

describe('controlarUnidad', () => {
  it('una unidad correcta pasa entera', () => {
    const r = controlarUnidad(unidadDePrueba(), ctx)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.descartados).toEqual([])
  })

  it('una salida que no tiene la forma de una unidad no pasa', () => {
    expect(problemasDe({ tema: 'can' }).length).toBeGreaterThan(0)
    expect(problemasDe('no es json')).not.toEqual([])
  })

  it('un ejercicio sin respuesta entre sus opciones no pasa el esquema', () => {
    const u = unidadDePrueba()
    const e = u.ejercicios.find((x) => x.tipo === 'completar')!
    if (e.tipo === 'completar') e.opciones = ['jumps', 'to jump']
    expect(problemasDe(u).join(' ')).toMatch(/opciones/)
  })

  it('descarta el ejercicio cuya pista regala la respuesta y avisa si faltan', () => {
    const u = unidadDePrueba()
    const completar = u.ejercicios.filter((x) => x.tipo === 'completar')
    completar[0].pista = 'La respuesta es swim.'
    completar[1].pista = 'Poné can’t... o mejor: cannot.'
    expect(pistaRegalaRespuesta(completar[0])).toBe(true)
    const problemas = problemasDe(u)
    expect(problemas.join(' ')).toMatch(/Faltan ejercicios válidos de tipo "completar"/)
    expect(problemas.join(' ')).toMatch(/la pista regala la respuesta/)
  })

  it('si sobran ejercicios, descarta el malo y la unidad sigue', () => {
    const u = unidadDePrueba()
    const ordenar = u.ejercicios.find((x) => x.tipo === 'ordenar')!
    ordenar.pista = `Queda así: ${ordenar.tipo === 'ordenar' ? ordenar.bloques.map((b) => b.texto).join(' ') : ''}`
    const r = controlarUnidad(u, ctx)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.descartados).toEqual([`${ordenar.id}: la pista regala la respuesta`])
      expect(r.unidad.ejercicios.map((e) => e.id)).not.toContain(ordenar.id)
    }
  })

  it('frena un tema que no está en el mapa o con otro nivel', () => {
    const inventado = unidadDePrueba()
    inventado.tema.id = 'tema-inventado'
    expect(problemasDe(inventado, { ...ctx, temaEsperado: 'tema-inventado' }).join(' ')).toMatch(/no está en el mapa/)

    const otroNivel = unidadDePrueba()
    otroNivel.tema.nivel = 'A2'
    expect(problemasDe(otroNivel).join(' ')).toMatch(/El nivel de "can" es preA1/)
  })

  it('frena una unidad de otro tema que el leído en la tarea', () => {
    expect(problemasDe(unidadDePrueba(), { ...ctx, temaEsperado: 'to-be' }).join(' ')).toMatch(/tiene que ser del tema "to-be"/)
  })

  it('descarta los ejercicios que copian una oración de la tarea', () => {
    const u = unidadDePrueba()
    const tarea = ['penguins CAN swim very well!']
    const r = controlarUnidad(u, { ...ctx, oracionesDeLaTarea: tarea })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.descartados).toEqual(['cn-c1: copia una oración de la tarea'])
  })

  it('frena una unidad que no usa el vocabulario de la tarea (la tarea manda)', () => {
    const rutina = ['wake up', 'get up', 'brush my teeth', 'have breakfast', 'go to school', 'do my homework']
    const u = unidadDePrueba()
    expect(problemasDe(u, { ...ctx, vocabularioDeLaTarea: rutina }).join(' ')).toMatch(/de \d+ ejemplos usan el vocabulario de la tarea/)
    const ejercicios = controlarEjercicios({ ejercicios: u.ejercicios }, u.tema, { ...ctx, vocabularioDeLaTarea: rutina })
    expect(ejercicios.ok ? [] : ejercicios.problemas.join(' ')).toMatch(/de \d+ ejercicios usan el vocabulario de la tarea/)
  })

  it('pasa si usa el vocabulario de la tarea, también conjugado; con poco vocabulario no se controla', () => {
    expect(problemasDe(unidadDePrueba(), { ...ctx, vocabularioDeLaTarea: ['swim', 'fly', 'jumps', 'running', 'dance', 'climb'] })).toEqual([])
    expect(problemasDe(unidadDePrueba(), { ...ctx, vocabularioDeLaTarea: ['wake up', 'teeth'] })).toEqual([])
  })

  it('descarta los "Completá" que no tienen 4 opciones', () => {
    const u = unidadDePrueba()
    const c = u.ejercicios.find((e) => e.tipo === 'completar')!
    if (c.tipo === 'completar') c.opciones = c.opciones.slice(0, 3)
    const r = controlarUnidad(u, ctx)
    expect(r.ok && r.descartados).toEqual([`${c.id}: tiene que tener 4 opciones`])
  })

  it('frena palabras no aptas para chicos', () => {
    const u = unidadDePrueba()
    u.tema.analogia = 'Can es como una pistola de agua que siempre funciona.'
    expect(problemasDe(u).join(' ')).toMatch(/"pistola", que no es apta/)
  })
})

describe('controlarCuento', () => {
  const unidad = unidadDePrueba()
  const motivo = (datos: unknown, tarea: string[] = []) => {
    const r = controlarCuento(datos, unidad, tarea)
    return 'motivo' in r ? r.motivo : undefined
  }

  it('el código le pone id, tema y nivel de la unidad', () => {
    const r = controlarCuento({ ...cuentoDePrueba(), tema: 'otro', nivel: 'A2' }, unidad, [])
    expect('cuento' in r && [r.cuento.id, r.cuento.tema, r.cuento.nivel]).toEqual(['cuento-can', 'can', unidad.tema.nivel])
  })

  it('los 6 cuentos escritos a mano pasan (el control no frena cuentos buenos)', () => {
    for (const c of cuentos) {
      const r = controlarCuento(cuentoDePrueba(c.tema), { tema: { ...unidad.tema, id: c.tema } }, [])
      expect('motivo' in r ? `${c.id}: ${r.motivo}` : 'ok').toBe('ok')
    }
  })

  it('frena un cuento sin la palabra en el glosario o con preguntas de más', () => {
    const c = cuentoDePrueba()
    c.glosario = c.glosario.filter((g) => g.en !== 'frog')
    expect(motivo(c)).toMatch(/Faltan en el glosario: frog/)
    const d = cuentoDePrueba()
    d.preguntas = [...d.preguntas, d.preguntas[0]]
    expect(motivo(d)).toMatch(/preguntas/)
  })

  it('frena palabras no aptas, también en castellano', () => {
    const c = cuentoDePrueba()
    c.oraciones[0].es = 'Hoy es el show de los fantasma.'
    expect(motivo(c)).toMatch(/fantasma/)
  })

  it('frena un cuento que copia una oración de la tarea, aunque la tarea tenga el hueco', () => {
    expect(motivo(cuentoDePrueba(), ['The frog ___ jump very high.'])).toMatch(/copia una oración de la tarea/)
    expect(copiaDeLaTarea('The fox can run very fast.', ['The fox can run very fast'])).toBe(true)
    expect(copiaDeLaTarea('The fox can run very fast.', ['The fox ___ swim.'])).toBe(false)
    expect(copiaDeLaTarea('Katy can draw.', ['___'])).toBe(false)
  })

  it('frena una pregunta cuya respuesta no está en la oración que cita', () => {
    const c = cuentoDePrueba()
    const p = c.preguntas[0]
    if (p.tipo === 'opciones') p.oracion = 0 // "Today is the talent show." no dice qué hace la rana
    expect(motivo(c)).toMatch(/respuesta de la pregunta 1/)
  })

  it('un cuento malo no tira la unidad: queda sin cuento y se avisa por qué', () => {
    const u = unidadDePrueba()
    u.cuento!.preguntas = []
    const r = controlarUnidad(u, ctx)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.unidad.cuento).toBeUndefined()
      expect(r.descartados.join(' ')).toMatch(/^cuento: preguntas/)
    }
  })

  it('una unidad sin cuento (como las viejas) sigue pasando', () => {
    const { cuento: _, ...u } = unidadDePrueba()
    expect(controlarUnidad(u, ctx).ok).toBe(true)
  })
})
