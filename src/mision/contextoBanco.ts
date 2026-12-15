import { createContext, useContext } from 'react'
import { BANCO_PREPARADO, type Banco } from './mision'

// El banco de la Misión en curso, para que las tarjetas encuentren las ayudas y las opciones
// de su tema sin pasarlo de pantalla en pantalla. Por defecto, lo preparado.
export const ContextoBanco = createContext<Banco>(BANCO_PREPARADO)
export const useBanco = () => useContext(ContextoBanco)
