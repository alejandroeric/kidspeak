import { describe, expect, it } from 'vitest'
import { colorearPalabras, mensajeDeColores, peorColor } from './colores'

const colores = (esperado: string, ...alternativas: [string, number][]) =>
  colorearPalabras(
    esperado,
    alternativas.map(([texto, confianza]) => ({ texto, confianza })),
  ).map((p) => `${p.palabra}:${p.color}`)

describe('colores por palabra', () => {
  it('lo que entendió seguro va en verde, sin importar mayúsculas ni signos', () => {
    expect(colores('Three thin cats think.', ['three thin cats think', 0.9])).toEqual(['Three:verde', 'thin:verde', 'cats:verde', 'think.:verde'])
  })

  it('con poca confianza, o si solo aparece en otra alternativa, va en amarillo', () => {
    expect(colores('this', ['this', 0.1])).toEqual(['this:amarillo'])
    expect(colores('this', ['dis', 0.8], ['this', 0.2])).toEqual(['this:amarillo'])
    // Confianza 0: el reconocedor no la informó; no baja el color.
    expect(colores('this', ['this', 0])).toEqual(['this:verde'])
  })

  it('una palabra parecida es "casi" (amarillo); una que no se parece es naranja suave', () => {
    expect(colores('three', ['tree', 0.9])).toEqual(['three:amarillo'])
    expect(colores('mother', ['banana', 0.9])).toEqual(['mother:naranja'])
  })

  it('las palabras cortitas que el reconocedor pierde no se marcan en naranja', () => {
    expect(colores('The sheep is on the ship.', ['sheep on ship', 0.9])).toEqual([
      'The:amarillo',
      'sheep:verde',
      'is:amarillo',
      'on:verde',
      'the:amarillo',
      'ship.:verde',
    ])
  })

  it('el mensaje nunca reta, y el peor color decide', () => {
    const todo = colorearPalabras('van', [{ texto: 'van', confianza: 0.9 }])
    expect(mensajeDeColores(todo)).toMatch(/Se entendió todo/)
    const naranja = colorearPalabras('seven fish', [{ texto: 'hello fish', confianza: 0.9 }])
    expect(peorColor(naranja)).toBe('naranja')
    expect(mensajeDeColores(naranja)).toMatch(/Tortuga/)
    expect(peorColor(colorearPalabras('think', [{ texto: 'sink', confianza: 0.9 }]))).toBe('amarillo')
  })
})
