import { describe, expect, it } from 'vitest'
import { anonimizar } from './anonimizar.ts'

describe('anonimizar', () => {
  it('cambia el apodo del perfil esté donde esté, sin importar mayúsculas', () => {
    expect(anonimizar('Pupi is my name. I am PUPI and pupi likes dogs.', ['Pupi'])).toBe('Mia is my name. I am Mia and Mia likes dogs.')
  })

  it('cambia nombres con mayúscula en medio de la oración, siempre por el mismo', () => {
    expect(anonimizar('This is Tomás. I like Tomás and Juli.')).toBe('This is Mia. I like Mia and Leo.')
  })

  it('no toca lo que va con mayúscula en inglés ni el principio de las oraciones', () => {
    const texto = 'Complete the sentences. On Monday I speak English with Katy.\nWrite the answers.'
    expect(anonimizar(texto)).toBe(texto)
  })

  it('no toca las listas de vocabulario: después de coma, paréntesis o salto de renglón no hay nombres', () => {
    const texto =
      '1. Vocabulario clave (Actions)\nPor la mañana (In the morning): Wake up (Despertarse), Get up (Levantarse), Brush my teeth (Cepillarme los dientes).\nPor la tarde: Have lunch, Do my homework.'
    expect(anonimizar(texto)).toBe(texto)
  })

  it('en una lista igual cambia el apodo y los nombres en medio de una oración', () => {
    expect(anonimizar('Activities: Wake up, Get up.\nMy friend Juli gets up at 7. Pupi too.', ['Pupi'])).toBe(
      'Activities: Wake up, Get up.\nMy friend Leo gets up at 7. Mia too.',
    )
  })
})
