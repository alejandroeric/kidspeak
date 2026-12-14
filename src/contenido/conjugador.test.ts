import { describe, expect, it } from 'vitest'
import { can, haveGot, oracionToBe, plural, presentSimple, sujetoDe, terceraPersona, toBe } from './conjugador'

describe('to be', () => {
  it('elige am, is o are según el sujeto', () => {
    expect(toBe('I')).toBe('am')
    expect(toBe('she')).toBe('is')
    expect(toBe('it')).toBe('is')
    expect(toBe('you')).toBe('are')
    expect(toBe('they')).toBe('are')
  })
  it('arma afirmativa, negativa y pregunta', () => {
    expect(oracionToBe('I', 'happy', 'afirmativa')).toBe('I am happy.')
    expect(oracionToBe('he', 'at school', 'negativa')).toBe('He is not at school.')
    expect(oracionToBe('you', 'OK', 'pregunta')).toBe('Are you OK?')
  })
})

describe('present simple', () => {
  it('suma s, es o ies con he, she e it', () => {
    expect(terceraPersona('play')).toBe('plays')
    expect(terceraPersona('watch')).toBe('watches')
    expect(terceraPersona('wash')).toBe('washes')
    expect(terceraPersona('fix')).toBe('fixes')
    expect(terceraPersona('study')).toBe('studies')
    expect(terceraPersona('fly')).toBe('flies')
    expect(terceraPersona('go')).toBe('goes')
    expect(terceraPersona('do')).toBe('does')
    expect(terceraPersona('have')).toBe('has')
  })
  it('con vocal antes de la y solo suma s', () => {
    expect(terceraPersona('play')).toBe('plays')
    expect(terceraPersona('say')).toBe('says')
  })
  it('arma las tres formas', () => {
    expect(presentSimple('she', 'play', 'afirmativa', 'the piano')).toBe('She plays the piano.')
    expect(presentSimple('I', 'like', 'afirmativa', 'apples')).toBe('I like apples.')
    expect(presentSimple('he', 'eat', 'negativa', 'meat')).toBe("He doesn't eat meat.")
    expect(presentSimple('we', 'go', 'negativa', 'to school')).toBe("We don't go to school.")
    expect(presentSimple('he', 'play', 'pregunta', 'tennis')).toBe('Does he play tennis?')
    expect(presentSimple('you', 'like', 'pregunta', 'milk')).toBe('Do you like milk?')
  })
})

describe('have got y can', () => {
  it('have got cambia a has got con he, she e it', () => {
    expect(haveGot('I', 'a dog', 'afirmativa')).toBe('I have got a dog.')
    expect(haveGot('she', 'a pet', 'afirmativa')).toBe('She has got a pet.')
    expect(haveGot('he', 'a pencil', 'negativa')).toBe("He hasn't got a pencil.")
    expect(haveGot('you', 'a brother', 'pregunta')).toBe('Have you got a brother?')
  })
  it('can es igual para todos y el verbo no cambia', () => {
    expect(can('she', 'swim', 'afirmativa')).toBe('She can swim.')
    expect(can('I', 'whistle', 'negativa')).toBe("I can't whistle.")
    expect(can('you', 'ride', 'pregunta', 'a bike')).toBe('Can you ride a bike?')
  })
})

describe('plurales', () => {
  it('regla general y terminaciones especiales', () => {
    expect(plural('cat')).toBe('cats')
    expect(plural('box')).toBe('boxes')
    expect(plural('bus')).toBe('buses')
    expect(plural('dish')).toBe('dishes')
    expect(plural('baby')).toBe('babies')
    expect(plural('boy')).toBe('boys')
    expect(plural('tomato')).toBe('tomatoes')
    expect(plural('piano')).toBe('pianos')
  })
  it('irregulares', () => {
    expect(plural('child')).toBe('children')
    expect(plural('mouse')).toBe('mice')
    expect(plural('foot')).toBe('feet')
    expect(plural('sheep')).toBe('sheep')
    expect(plural('fish')).toBe('fish')
  })
})

describe('sujetoDe', () => {
  it('reconoce pronombres, singulares y plurales', () => {
    expect(sujetoDe('She')).toBe('she')
    expect(sujetoDe('I')).toBe('I')
    expect(sujetoDe('My cat')).toBe('it')
    expect(sujetoDe('The dogs')).toBe('they')
    expect(sujetoDe('The children')).toBe('they')
    expect(sujetoDe('Katy and Max')).toBe('they')
    expect(sujetoDe('The bus')).toBe('it')
  })
})
