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
})
