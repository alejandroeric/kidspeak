import { describe, expect, it } from 'vitest'
import { EJERCICIOS, ESTRATEGIAS, TEMAS, type EjercicioDeUnidad } from '@/contenido'
import { ayudaDe, clasificarError, escalonesDisponibles, escalonParaError, siguienteEscalon, type Escalon } from './escalera'

const ej = (id: string) => EJERCICIOS.find((e) => e.id === id)!
const fuentesDe = (e: EjercicioDeUnidad) => ({ tema: TEMAS.find((t) => t.id === e.tema), estrategias: ESTRATEGIAS, ejercicios: EJERCICIOS })

describe('clasificarError', () => {
  it('reconoce la forma del verbo, la ortografía, la palabra parecida y el orden', () => {
    expect(clasificarError(ej('ps-c1'), 'go')).toBe('forma-del-verbo') // go por goes
    expect(clasificarError(ej('ps-c1'), 'gos')).toBe('ortografia') // casi goes
    expect(clasificarError(ej('tb-c1'), 'am')).toBe('palabra-equivocada') // otra opción, no "casi is"
    expect(clasificarError(ej('ps-c2'), "don't")).toBe('palabra-equivocada')
    expect(clasificarError(ej('tb-o1'))).toBe('orden')
    expect(clasificarError(ej('ps-e1'), 'play')).toBe('forma-del-verbo')
  })

  it('si no lo puede saber, no inventa', () => {
    expect(clasificarError(ej('tb-c1'), 'banana')).toBeUndefined()
    expect(clasificarError(ej('tb-e1'))).toBeUndefined() // tocó otra palabra de la oración
  })

  it('cada tipo de error elige el primer escalón de pedagogia.json', () => {
    expect(escalonParaError('forma-del-verbo')).toBe('pista')
    expect(escalonParaError('orden')).toBe('bloques-color')
    expect(escalonParaError('palabra-equivocada')).toBe('analogia')
    expect(escalonParaError(undefined)).toBeUndefined()
  })
})

describe('ayudas de un ejercicio', () => {
  it('arma cada escalón con lo que ya existe: estrategias, regla del tema, traducción y un gemelo', () => {
    const e = ej('tb-c1')
    const f = fuentesDe(e)
    expect(ayudaDe('pista', e, f)?.texto).toBe(e.pista)
    expect(ayudaDe('significado', e, f)?.texto).toContain(e.traduccion)
    expect(ayudaDe('regla-simple', e, f)?.texto).toContain(TEMAS.find((t) => t.id === 'to-be')!.regla)
    expect(ayudaDe('analogia', e, f)?.texto).toBe(ESTRATEGIAS.find((s) => s.id === 'tb-analogia')!.texto)
    const modelo = ayudaDe('modelo-y-repetir', e, f)!
    expect(modelo.ejemplo?.en).not.toContain('She is my best friend') // nunca el mismo ejercicio resuelto
    expect(escalonesDisponibles(e, f)[0]).toBe('pista')
  })

  it('sin estrategia escrita, no hay paso a paso inventado', () => {
    const e = ej('tb-c1') // to-be no tiene paso a paso
    expect(ayudaDe('paso-a-paso', e, fuentesDe(e))).toBeUndefined()
  })
})

describe('siguienteEscalon', () => {
  const todos: Escalon[] = [
    'pista',
    'significado',
    'regla-simple',
    'analogia',
    'comparar-espanol',
    'bloques-color',
    'ejemplo-cotidiano',
    'modelo-y-repetir',
  ]

  it('"Explicámelo de otra forma" sube la escalera en orden, sin repetir, hasta agotarla', () => {
    const dados: Escalon[] = ['pista']
    for (;;) {
      const s = siguienteEscalon(todos, dados, {})
      if (!s) break
      expect(dados).not.toContain(s)
      dados.push(s)
    }
    expect(dados).toEqual(todos)
  })

  it('empieza por el que le sirvió antes o el del tipo de error, y después sigue en orden', () => {
    expect(siguienteEscalon(todos, ['pista'], {}, 'bloques-color')).toBe('bloques-color')
    expect(siguienteEscalon(todos, ['pista', 'bloques-color'], {}, 'bloques-color')).toBe('ejemplo-cotidiano')
  })

  it('cada botón va a su ruta; si ya la usó, sigue con la escalera', () => {
    expect(siguienteEscalon(todos, ['pista'], { parte: 'regla' })).toBe('regla-simple')
    expect(siguienteEscalon(todos, ['pista', 'regla-simple'], { parte: 'regla' })).toBe('comparar-espanol')
    expect(siguienteEscalon(todos, ['pista'], { parte: 'palabras' })).toBe('significado')
    expect(siguienteEscalon(todos, ['pista', 'regla-simple', 'comparar-espanol'], { parte: 'regla' })).toBe('bloques-color')
  })
})
