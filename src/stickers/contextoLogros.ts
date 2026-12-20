import { createContext, useContext } from 'react'
import type { Logro } from './catalogo'

// Lo que las pantallas le avisan a la app para los stickers: que logró algo y que hoy practicó.
// La app decide si eso da un sticker nuevo (src/stickers/logros.ts) y lo festeja.

export type ServicioLogros = {
  lograr: (logro: Logro) => void
  /** Hizo algo de práctica hoy (un ejercicio, una grabación, un cuento): suma el día. */
  practicar: () => void
}

/** Sin app alrededor (tests, vistas sueltas): no anota nada. */
export const SIN_LOGROS: ServicioLogros = { lograr: () => {}, practicar: () => {} }

export const ContextoLogros = createContext<ServicioLogros>(SIN_LOGROS)
export const useLogros = () => useContext(ContextoLogros)
