import { describe, expect, it } from 'vitest'
import { EJERCICIOS } from '@/contenido'
import { unidadDePrueba } from '../../supabase/functions/_shared/unidad/deprueba.ts'
import {
  agregarRepasoSiHaceFalta,
  armarMision,
  armarMisionDeUnidad,
  claveDeVuelta,
  conExtra,
  conVuelta,
  corregirCompletar,
  corregirOrdenar,
  ejemplosParaMirar,
  leCosto,
  mezclarBloques,
  opcionesDeCompletar,
  opcionesDeCorreccion,
  oracionCompleta,
  ordenEstable,
} from './mision'

const bien = { aciertoPrimerIntento: true, pistasUsadas: 0, resuelto: true }
const conPista = { aciertoPrimerIntento: false, pistasUsadas: 1, resuelto: true }

describe('armarMision', () => {
  it('tiene las 6 estaciones en orden, con el cuento antes de volver a la tarea', () => {
    expect(armarMision('can').estaciones.map((e) => e.tipo)).toEqual(['explora', 'mira', 'practica', 'proba', 'cuento', 'tarea'])
    expect(armarMision('can').cuento?.tema).toBe('can')
  })
  it('práctica y prueba traen un ejercicio de cada tipo, sin repetir', () => {
    const m = armarMision('present-simple')
    const practica = m.estaciones.find((e) => e.tipo === 'practica')!.ejercicios
    const proba = m.estaciones.find((e) => e.tipo === 'proba')!.ejercicios
    expect(practica.map((e) => e.tipo)).toEqual(['completar', 'ordenar', 'encontrar-error'])
    expect(proba.map((e) => e.tipo)).toEqual(['completar', 'ordenar', 'encontrar-error'])
    expect(practica.map((e) => e.id).some((id) => proba.some((p) => p.id === id))).toBe(false)
  })
})

describe('Misión de una unidad armada por la IA', () => {
  it('si la unidad trae cuento, suma la estación antes de volver a la tarea', () => {
    const tipos = armarMisionDeUnidad(unidadDePrueba()).estaciones.map((e) => e.tipo)
    expect(tipos.slice(-2)).toEqual(['cuento', 'tarea'])
  })
  it('en un tema escrito a mano armado desde la tarea, la explicación y los ejercicios son los de la unidad', () => {
    const u = unidadDePrueba()
    u.tema.nombreEs = 'Mi rutina'
    const m = armarMisionDeUnidad(u)
    expect(m.tema.nombreEs).toBe('Mi rutina')
    const ids = new Set(u.ejercicios.map((e) => e.id))
    const deEstaciones = m.estaciones.flatMap((e) => e.ejercicios)
    expect(deEstaciones.length).toBeGreaterThan(0)
    expect(deEstaciones.every((e) => ids.has(e.id))).toBe(true)
    expect(m.banco.temas.find((t) => t.id === 'can')?.nombreEs).toBe('Mi rutina')
  })
  it('una unidad sin cuento (las viejas, o si el cuento no pasó los controles) no tiene esa estación', () => {
    const { cuento: _, ...u } = unidadDePrueba()
    expect(armarMisionDeUnidad(u).estaciones.map((e) => e.tipo)).not.toContain('cuento')
  })
})

describe('repaso del prerrequisito', () => {
  it('se considera que le costó si la mayoría necesitó pista', () => {
    expect(leCosto([bien, bien, conPista])).toBe(false)
    expect(leCosto([bien, conPista, conPista])).toBe(true)
  })
  it('si le costó, agrega un repaso de Verb To Be antes de Probá sola', () => {
    const m = agregarRepasoSiHaceFalta(armarMision('have-got'), [conPista, conPista, bien])
    expect(m.estaciones.map((e) => e.tipo)).toEqual(['explora', 'mira', 'practica', 'repaso', 'proba', 'cuento', 'tarea'])
    const repaso = m.estaciones.find((e) => e.tipo === 'repaso')!
    expect(repaso.tema).toBe('to-be')
    expect(repaso.ejercicios.every((e) => e.tema === 'to-be')).toBe(true)
  })
  it('si le fue bien, o el tema no tiene prerrequisito, no cambia', () => {
    expect(agregarRepasoSiHaceFalta(armarMision('can'), [bien, bien, bien]).estaciones).toHaveLength(6)
    expect(agregarRepasoSiHaceFalta(armarMision('to-be'), [conPista, conPista, conPista]).estaciones).toHaveLength(6)
  })
  it('no agrega dos repasos', () => {
    const una = agregarRepasoSiHaceFalta(armarMision('can'), [conPista, conPista])
    expect(agregarRepasoSiHaceFalta(una, [conPista, conPista]).estaciones).toHaveLength(7)
  })
})

describe('corrección', () => {
  it('completar acepta mayúsculas, espacios y apóstrofos distintos', () => {
    expect(corregirCompletar(['is'], ' IS ')).toBe(true)
    expect(corregirCompletar(["doesn't", 'does not'], 'doesn’t')).toBe(true)
    expect(corregirCompletar(["doesn't", 'does not'], 'does  not')).toBe(true)
    expect(corregirCompletar(['is'], 'are')).toBe(false)
    expect(corregirCompletar(['is'], '')).toBe(false)
  })
  it('ordenar compara el orden de los bloques', () => {
    expect(corregirOrdenar(['The cat', 'is', 'small'], ['The cat', 'is', 'small'])).toBe(true)
    expect(corregirOrdenar(['The cat', 'is', 'small'], ['is', 'The cat', 'small'])).toBe(false)
    expect(corregirOrdenar(['The cat', 'is', 'small'], ['The cat', 'is'])).toBe(false)
  })
  it('las opciones para corregir incluyen la corrección y no la palabra mal', () => {
    for (const e of EJERCICIOS) {
      if (e.tipo !== 'encontrar-error') continue
      const opciones = opcionesDeCorreccion(e)
      expect(opciones, e.id).toContain(e.correccion)
      expect(
        opciones.map((o) => o.toLowerCase()),
        e.id,
      ).not.toContain(e.palabras[e.indiceError].toLowerCase())
      expect(new Set(opciones.map((o) => o.toLowerCase())).size, e.id).toBe(opciones.length)
      // 4 opciones, salvo que el tema no tenga más palabras que no puedan ir bien también (preposiciones).
      expect(opciones.length, e.id).toBeGreaterThanOrEqual(e.tema === 'preposiciones' ? 3 : 4)
      expect(opciones.length, e.id).toBeLessThanOrEqual(4)
    }
  })
  it('las opciones son formas de la misma palabra y nunca otra que también iría bien', () => {
    const buscar = (id: string) => EJERCICIOS.find((e) => e.id === id) as Extract<(typeof EJERCICIOS)[number], { tipo: 'encontrar-error' }>
    // He are my brother → is: las otras formas de to be, pero no "isn't" (también iría bien).
    expect([...opcionesDeCorreccion(buscar('tb-e1'))].sort()).toEqual(['am', "aren't", 'be', 'is'])
    // Has they got a car? → Have: en mayúscula como la correcta, y sin "Haven't".
    const hg = opcionesDeCorreccion(buscar('hg-e2'))
    expect(hg).toContain('Have')
    expect(hg.every((o) => /^[A-Z]/.test(o))).toBe(true)
    expect(hg).not.toContain("Haven't")
    // The apple is in the table → on: "under" también iría bien ("is under the" en otro ejercicio).
    expect(opcionesDeCorreccion(buscar('pr-e1'))).not.toContain('under')
  })
})

describe('mezclas', () => {
  it('son siempre iguales para el mismo ejercicio', () => {
    expect(ordenEstable([1, 2, 3, 4], 'x')).toEqual(ordenEstable([1, 2, 3, 4], 'x'))
  })
  it('los bloques nunca empiezan ya ordenados', () => {
    for (const e of EJERCICIOS) {
      if (e.tipo !== 'ordenar') continue
      const mezcla = mezclarBloques(e.bloques, e.id)
      expect(
        mezcla.map((b) => b.texto),
        e.id,
      ).not.toEqual(e.bloques.map((b) => b.texto))
    }
  })
})

describe('oracionCompleta', () => {
  it('arma la oración corregida de cada tipo', () => {
    for (const e of EJERCICIOS) {
      const o = oracionCompleta(e)
      expect(o, e.id).not.toContain('___')
      expect(o, e.id).toMatch(/[.?!]$/)
    }
  })
})

describe('más práctica por Misión', () => {
  /** Una unidad como las nuevas: 18 ejercicios, seis de cada tipo. */
  function unidadGrande() {
    const u = unidadDePrueba()
    const copias = [1, 2].flatMap((n) => u.ejercicios.map((e) => ({ ...e, id: `${e.id}-${n}` })))
    return { ...u, ejercicios: [...u.ejercicios, ...copias] }
  }

  it('con 18 ejercicios: 9 con ayuda y 9 sola, distintos, intercalando los tipos', () => {
    const m = armarMisionDeUnidad(unidadGrande())
    const practica = m.estaciones.find((e) => e.tipo === 'practica')!.ejercicios
    const proba = m.estaciones.find((e) => e.tipo === 'proba')!.ejercicios
    expect(practica).toHaveLength(9)
    expect(proba).toHaveLength(9)
    expect(practica.slice(0, 3).map((e) => e.tipo)).toEqual(['completar', 'ordenar', 'encontrar-error'])
    expect(practica.some((e) => proba.includes(e))).toBe(false)
  })

  it('la dificultad sube: con ayuda, de fácil a medio; sola, de medio a desafío', () => {
    const u = unidadGrande()
    // Como los deja el servidor: de más fácil a más difícil.
    u.ejercicios.sort((a, b) => a.dificultad! - b.dificultad!)
    const dificultades = (unidad: typeof u, tipo: string) =>
      armarMisionDeUnidad(unidad)
        .estaciones.find((e) => e.tipo === tipo)!
        .ejercicios.map((e) => e.dificultad)
    // 9 de cada tipo: 3 fáciles, 3 medios y 3 de desafío. Con 6 (dos de cada una), como los pide la IA:
    const seis = { ...u, ejercicios: u.ejercicios.filter((e) => !e.id.endsWith('-2')) }
    expect(dificultades(seis, 'practica')).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2])
    expect(dificultades(seis, 'proba')).toEqual([2, 2, 2, 3, 3, 3, 3, 3, 3])
    // Si se descartó alguno, "Probá sola" igual termina con el de desafío.
    const cinco = { ...seis, ejercicios: seis.ejercicios.filter((e) => !(e.dificultad === 1 && e.id.endsWith('-1'))) }
    expect(dificultades(cinco, 'proba').slice(-3)).toEqual([3, 3, 3])
  })

  it('al repasar cambian el orden y el reparto, sin repetir entre estaciones y con la misma dificultad', () => {
    const u = unidadGrande()
    u.ejercicios = u.ejercicios.filter((e) => !e.id.endsWith('-2')).sort((a, b) => a.dificultad! - b.dificultad!)
    const base = armarMisionDeUnidad(u)
    const de = (m: typeof base, tipo: string) => m.estaciones.find((e) => e.tipo === tipo)!.ejercicios
    const ids = (m: typeof base) => [...de(m, 'practica'), ...de(m, 'proba')].map((e) => e.id)
    for (const n of [1, 2, 3]) {
      const otra = conVuelta(base, n)
      expect(ids(otra)).not.toEqual(ids(base))
      expect(new Set(ids(otra)).size).toBe(18)
      expect(de(otra, 'practica').map((e) => e.dificultad)).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2])
      expect(de(otra, 'proba').map((e) => e.dificultad)).toEqual([2, 2, 2, 3, 3, 3, 3, 3, 3])
    }
    expect(ids(conVuelta(base, 0))).toEqual(ids(base))
    // Los temas fijos tienen 3 por tipo: van rotando, y también aparece el que no se usaba.
    const can = armarMision('can')
    expect(new Set([0, 1, 2].flatMap((n) => ids(conVuelta(can, n)))).size).toBe(9)
  })

  it('con material nuevo: una vuelta trae los ejercicios nuevos y la siguiente los de siempre; el cuento pasa por todas sus tandas', () => {
    const can = armarMision('can')
    const nuevos = unidadDePrueba().ejercicios.map((e) => ({ ...e, id: `extra-${e.id}` }))
    const tanda = (n: number) => can.cuento!.preguntas.map((p) => (p.tipo === 'opciones' ? { ...p, pregunta: `T${n} ${p.pregunta}` } : p))
    const m = conExtra(can, { id: 'x1', material: { ejercicios: nuevos, preguntas: [tanda(1), tanda(2)] } })
    // La primera vez no cambia nada, y las vueltas se cuentan aparte: lo nuevo sale en la primera que viene.
    expect(m.estaciones).toEqual(can.estaciones)
    expect([claveDeVuelta(can), claveDeVuelta(m)]).toEqual(['can', 'x1'])
    const son = (n: number) => conVuelta(m, n).estaciones.flatMap((e) => e.ejercicios.map((x) => x.id.startsWith('extra-')))
    expect(new Set(son(1))).toEqual(new Set([true]))
    expect(new Set(son(2))).toEqual(new Set([false]))
    expect(new Set(son(3))).toEqual(new Set([true]))
    expect([1, 2, 3].map((n) => conVuelta(m, n).cuento!.preguntas)).toEqual([tanda(1), tanda(2), can.cuento!.preguntas])
    // Si solo salieron las preguntas, los ejercicios siguen rotando como antes.
    const soloPreguntas = conExtra(can, { id: 'x1', material: { ejercicios: [], preguntas: [tanda(1)] } })
    expect(conVuelta(soloPreguntas, 1).estaciones).toEqual(conVuelta(can, 1).estaciones)
  })

  it('los temas escritos a mano (3 por tipo) siguen dando 3 y 3', () => {
    const m = armarMision('can')
    expect(m.estaciones.find((e) => e.tipo === 'practica')!.ejercicios).toHaveLength(3)
    expect(m.estaciones.find((e) => e.tipo === 'proba')!.ejercicios).toHaveLength(3)
  })

  it('"Escuchá y mirá" muestra 6 ejemplos, pasando por todas las partes', () => {
    const tema = unidadDePrueba().tema
    const ejemplos = ejemplosParaMirar(tema)
    expect(ejemplos).toHaveLength(6)
    expect(ejemplos.slice(0, tema.partes.length)).toEqual(tema.partes.map((p) => p.ejemplos[0]))
  })

  it('todos los "Completá" escritos a mano tienen 4 opciones', () => {
    for (const e of EJERCICIOS) if (e.tipo === 'completar') expect(e.opciones, e.id).toHaveLength(4)
  })

  it('a un "Completá" viejo con 2 opciones se le suman otras del tema, sin respuestas que vayan bien', () => {
    const viejo = { ...EJERCICIOS.find((e) => e.id === 'ps-c1')!, id: 'viejo', opciones: ['go', 'goes'] } as Extract<
      (typeof EJERCICIOS)[number],
      { tipo: 'completar' }
    >
    const opciones = opcionesDeCompletar(viejo)
    expect(opciones).toHaveLength(4)
    expect(opciones.slice(0, 2)).toEqual(['go', 'goes'])
    expect(opciones.filter((o) => viejo.respuestas.includes(o))).toEqual(['goes'])
  })
})
