// Solo para tests: una unidad válida armada con el contenido preparado de "can", con la misma
// forma que devolvería la IA. Cada test le rompe una cosa para ver que el control la frena.
import tema from '../../../../knowledge/can.json' with { type: 'json' }
import ejercicios from '../../../../content/ejercicios/can.json' with { type: 'json' }
import estrategias from '../../../../content/estrategias.json' with { type: 'json' }
import type { Unidad } from '../contenido/esquemas.ts'

export function unidadDePrueba(): Unidad {
  return structuredClone({
    tema,
    ejercicios,
    estrategias: estrategias.filter((e) => e.tema === 'can'),
  }) as Unidad
}
