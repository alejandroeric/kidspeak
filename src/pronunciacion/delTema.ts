import { elegir, mezclar, palabrasSueltas, parejasDe, type Azar } from '@/juegos/datosJuegos'
import { oracionCompleta, type Mision } from '@/mision/mision'
import { ID_DEL_TEMA, type Practica } from './practicas'

// Palabras y frases de un tema para decir en voz alta. Las elige el código de lo que el tema ya trae
// (glosario y oraciones del cuento, ejemplos y ejercicios, también los nuevos del repaso): no llama a la IA.

export const PALABRAS_POR_TANDA = 4
export const FRASES_POR_TANDA = 2

/** La frase es la clave en el cuaderno, y la base acepta hasta 60 letras. */
const LARGO_MAXIMO = 60
const esFraseCorta = (en: string) => {
  const palabras = en.trim().split(/\s+/).length
  return palabras >= 3 && palabras <= 8 && en.length <= LARGO_MAXIMO && !/["“”/()_]/.test(en)
}

type ParaDecir = { en: string; es?: string }

function frasesDe(m: Mision): ParaDecir[] {
  const deEjercicios = [...m.propios, ...(m.extra?.ejercicios ?? [])]
    .filter((e) => e.tema === m.tema.id)
    .map((e) => ({ en: oracionCompleta(e), es: e.traduccion }))
  return [...deEjercicios, ...m.tema.partes.flatMap((p) => p.ejemplos), ...(m.cuento?.oraciones ?? [])].filter((f) => esFraseCorta(f.en))
}

/**
 * Una tanda: 4 palabras y 2 frases cortas. `vistas` es lo que ya dijo, de lo más viejo a lo más nuevo: primero sale
 * lo que todavía no dijo y, cuando se termina, lo de hace más tiempo.
 */
export function practicaDelTema(titulo: string, misiones: readonly Mision[], vistas: readonly string[], azar: Azar = Math.random): Practica {
  const conTraduccion: ParaDecir[] = parejasDe(misiones, 2, azar)
  // Un tema sin cuento no trae traducciones: quedan las palabras de su vocabulario.
  const palabras = conTraduccion.length ? conTraduccion : mezclar(palabrasSueltas(misiones), azar).map((en): ParaDecir => ({ en }))
  const clave = (x: ParaDecir) => x.en
  const elegidas = [
    ...elegir(palabras, [], PALABRAS_POR_TANDA, vistas, clave),
    ...elegir(mezclar(misiones.flatMap(frasesDe), azar), [], FRASES_POR_TANDA, vistas, clave),
  ]
  return {
    id: ID_DEL_TEMA,
    tipo: 'tema',
    titulo,
    frases: elegidas.map(clave),
    traducciones: Object.fromEntries(elegidas.flatMap((x) => (x.es ? [[x.en, x.es]] : []))),
  }
}
