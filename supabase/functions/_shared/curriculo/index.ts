import { z } from 'zod'
import { PEDAGOGIA, SONIDO, TEMA_MAPA } from './esquema.ts'
import mapa from './mapa.json' with { type: 'json' }
import pedagogia from './pedagogia.json' with { type: 'json' }
import sonidos from './sonidos.json' with { type: 'json' }

// Carga y valida la base pedagógica. Si un archivo no cumple el esquema, falla al importar.

export const MAPA = z.array(TEMA_MAPA).parse(mapa)
export const SONIDOS = z.array(SONIDO).parse(sonidos)
export const PEDAGOGIA_BASE = PEDAGOGIA.parse(pedagogia)

export * from './esquema.ts'
