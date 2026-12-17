// Solo para tests: una unidad válida armada con el contenido preparado de "can", con la misma
// forma que devolvería la IA. Cada test le rompe una cosa para ver que el control la frena.
import tema from '../../../../knowledge/can.json' with { type: 'json' }
import ejercicios from '../../../../content/ejercicios/can.json' with { type: 'json' }
import estrategias from '../../../../content/estrategias.json' with { type: 'json' }
import cuentos from '../../../../content/cuentos.json' with { type: 'json' }
import type { Unidad } from '../contenido/esquemas.ts'

/** El cuento como lo manda la IA: sin id, tema ni nivel (esos los pone el código). */
export function cuentoDePrueba(tema = 'can') {
  const { id: _id, tema: _tema, nivel: _nivel, ...cuento } = cuentos.find((c) => c.tema === tema)!
  return structuredClone(cuento)
}

export function unidadDePrueba(): Unidad {
  return structuredClone({
    tema,
    ejercicios,
    estrategias: estrategias.filter((e) => e.tema === 'can'),
    // Como queda guardada: con id, tema y nivel, que le pone el control.
    cuento: cuentos.find((c) => c.tema === 'can'),
  }) as Unidad
}

/** Lo que devolvería la IA en cada paso del armado (teoría, ejercicios y cuento) para armar esta unidad. */
export function respuestasDeUnidad(u: Unidad): Record<'armar-tema' | 'armar-ejercicios' | 'armar-cuento', string> {
  return {
    'armar-tema': JSON.stringify({ tema: u.tema, estrategias: u.estrategias }),
    'armar-ejercicios': JSON.stringify({ ejercicios: u.ejercicios }),
    'armar-cuento': JSON.stringify({ cuento: u.cuento ?? null }),
  }
}
