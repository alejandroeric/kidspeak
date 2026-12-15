import { esTemaPreparado, temaPorId } from '@/mision/mision'
import type { UnidadGuardada } from './servicio'

// Título y nombre en castellano de una unidad guardada: de la unidad generada o del tema preparado.
export const tituloDeUnidad = (u: Pick<UnidadGuardada, 'tema' | 'unidad'>) =>
  u.unidad?.tema.titulo ?? (esTemaPreparado(u.tema) ? temaPorId(u.tema).titulo : u.tema)
export const nombreEsDeUnidad = (u: Pick<UnidadGuardada, 'tema' | 'unidad'>) =>
  u.unidad?.tema.nombreEs ?? (esTemaPreparado(u.tema) ? temaPorId(u.tema).nombreEs : '')
