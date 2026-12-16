import type { ItemCuaderno } from '@/cuaderno/cuaderno'
import { crearRepositorioSincronizado, type Fuente, type RepositorioSincronizado } from './repositorioSincronizado'

// "Mi cuaderno de repaso", con copia en la compu y cola de cambios (ver repositorioSincronizado).

export type FuenteCuaderno = Fuente<ItemCuaderno>
export type RepositorioCuaderno = RepositorioSincronizado<ItemCuaderno>

export const crearRepositorioCuaderno = (usuarioId: string, fuente: FuenteCuaderno): RepositorioCuaderno =>
  crearRepositorioSincronizado(usuarioId, fuente, 'cuaderno', 'cuadernoPendientes')
