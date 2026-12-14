import { z } from 'zod'
import canTema from '../../knowledge/can.json'
import haveGotTema from '../../knowledge/have-got.json'
import plurales from '../../knowledge/plurales.json'
import preposiciones from '../../knowledge/preposiciones.json'
import presentSimple from '../../knowledge/present-simple.json'
import toBe from '../../knowledge/to-be.json'
import ejCan from '../../content/ejercicios/can.json'
import ejHaveGot from '../../content/ejercicios/have-got.json'
import ejPlurales from '../../content/ejercicios/plurales.json'
import ejPreposiciones from '../../content/ejercicios/preposiciones.json'
import ejPresentSimple from '../../content/ejercicios/present-simple.json'
import ejToBe from '../../content/ejercicios/to-be.json'
import cuentos from '../../content/cuentos.json'
import estrategias from '../../content/estrategias.json'
import trabalenguas from '../../content/trabalenguas.json'
import { CUENTO, EJERCICIO, ESTRATEGIA, TEMA, TRABALENGUAS } from './esquemas'

// Punto de entrada del contenido preparado. Valida todo al cargar: si algo no tiene la forma
// correcta, falla acá (y en los tests) en lugar de mostrarle algo roto a la alumna.

export const TEMAS = z.array(TEMA).parse([toBe, presentSimple, haveGotTema, canTema, preposiciones, plurales])
export const EJERCICIOS = z.array(EJERCICIO).parse([...ejToBe, ...ejPresentSimple, ...ejHaveGot, ...ejCan, ...ejPreposiciones, ...ejPlurales])
export const ESTRATEGIAS = z.array(ESTRATEGIA).parse(estrategias)
export const CUENTOS = z.array(CUENTO).parse(cuentos)
export const TRABALENGUAS_LISTA = z.array(TRABALENGUAS).parse(trabalenguas)

export * from './esquemas'
