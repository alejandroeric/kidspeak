import { problemaDePista } from '../../supabase/functions/_shared/unidad/controles.ts'
import { describe, expect, it } from 'vitest'
import { plural } from './conjugador'
import { prerrequisitosDe, ordenDeEstudio } from './grafo'
import { CUENTOS, EJERCICIOS, ESTRATEGIAS, ID_TEMA, TEMAS, TRABALENGUAS_LISTA, type Tema } from './index'

// Si el contenido preparado se rompe al editarlo a mano, estos tests lo frenan.

describe('temas', () => {
  it('están los 6 temas del MVP, una vez cada uno', () => {
    expect(TEMAS.map((t) => t.id).sort()).toEqual([...ID_TEMA.options].sort())
  })
})

describe('grafo de prerrequisitos', () => {
  it('Verb To Be va antes que todos los demás', () => {
    const orden = ordenDeEstudio(TEMAS)
    expect(orden[0]).toBe('to-be')
    for (const t of TEMAS.filter((t) => t.id !== 'to-be')) expect(prerrequisitosDe(t.id, TEMAS)).toContain('to-be')
  })
  it('en Present Simple, la afirmativa va antes que las preguntas con do/does', () => {
    const partes = TEMAS.find((t) => t.id === 'present-simple')!.partes.map((p) => p.id)
    expect(partes.indexOf('afirmativa')).toBeLessThan(partes.indexOf('preguntas'))
  })
  it('detecta un ciclo', () => {
    const a = { ...TEMAS[0], prerrequisitos: ['can'] } as Tema
    const b = { ...TEMAS.find((t) => t.id === 'can')!, prerrequisitos: ['to-be'] } as Tema
    expect(() => ordenDeEstudio([a, b])).toThrow(/Ciclo/)
  })
  it('devuelve prerrequisitos indirectos del más básico al más cercano', () => {
    const temas = [
      { ...TEMAS[0], id: 'to-be', prerrequisitos: [] },
      { ...TEMAS[0], id: 'have-got', prerrequisitos: ['to-be'] },
      { ...TEMAS[0], id: 'can', prerrequisitos: ['have-got'] },
    ] as Tema[]
    expect(prerrequisitosDe('can', temas)).toEqual(['to-be', 'have-got'])
  })
})

describe('ejercicios', () => {
  it('los ids no se repiten', () => {
    const ids = EJERCICIOS.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('cada tema tiene los 3 tipos de ejercicio', () => {
    for (const tema of TEMAS) {
      const tipos = new Set(EJERCICIOS.filter((e) => e.tema === tema.id).map((e) => e.tipo))
      expect([...tipos].sort(), tema.id).toEqual(['completar', 'encontrar-error', 'ordenar'])
    }
  })
  it('cada ejercicio apunta a una parte que existe en su tema', () => {
    for (const e of EJERCICIOS) {
      const partes = TEMAS.find((t) => t.id === e.tema)!.partes.map((p) => p.id)
      expect(partes, e.id).toContain(e.parte)
    }
  })
  it('las pistas van en dos escalones y cumplen las mismas reglas que las de la IA', () => {
    // Sin la respuesta en el primer escalón, sin "...", sin palabras de gramática y con un ejemplo que no es el ejercicio.
    for (const e of EJERCICIOS) {
      expect(problemaDePista(e), e.id).toBeUndefined()
      expect(e.pistaEjemplo, e.id).toBeDefined()
    }
  })
  it('los plurales de los ejercicios coinciden con el conjugador', () => {
    expect(plural('dog')).toBe('dogs')
    expect(plural('box')).toBe('boxes')
    expect(plural('child')).toBe('children')
    expect(plural('mouse')).toBe('mice')
  })
})

describe('ayudas, cuentos y trabalenguas', () => {
  it('cada tema tiene al menos 3 ayudas de Katy de tipos distintos', () => {
    for (const tema of TEMAS) {
      const tipos = new Set(ESTRATEGIAS.filter((e) => e.tema === tema.id).map((e) => e.tipo))
      expect(tipos.size, tema.id).toBeGreaterThanOrEqual(3)
    }
  })
  it('hay un cuento por tema y sus palabras clave aparecen en el texto', () => {
    expect(CUENTOS.map((c) => c.tema).sort()).toEqual([...ID_TEMA.options].sort())
    for (const c of CUENTOS) {
      const texto = c.oraciones.map((o) => o.en).join(' ')
      for (const p of c.palabrasClave) expect(texto, `${c.id}: ${p}`).toContain(p)
    }
  })
  it('hay entre 3 y 6 trabalenguas, todos en inglés', () => {
    expect(TRABALENGUAS_LISTA.length).toBeGreaterThanOrEqual(3)
    expect(TRABALENGUAS_LISTA.length).toBeLessThanOrEqual(6)
    for (const t of TRABALENGUAS_LISTA) expect(t.texto).toMatch(/^[A-Za-z ,.'!?]+$/)
  })
})
