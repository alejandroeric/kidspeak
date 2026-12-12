// Candado parental sencillo: una multiplicación que una alumna de primaria baja no resuelve de memoria.
// No es seguridad (la cuenta ya está protegida por el login); solo evita entrar al modo adulto sin querer.

export type Desafio = { a: number; b: number }

/** `azar` devuelve un número en [0, 1), como Math.random. Inyectable para los tests. */
export function nuevoDesafio(azar: () => number = Math.random): Desafio {
  const entre = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1))
  return { a: entre(6, 9), b: entre(12, 19) }
}

export function respuestaCorrecta(desafio: Desafio, respuesta: string): boolean {
  const limpio = respuesta.trim()
  return /^\d+$/.test(limpio) && Number(limpio) === desafio.a * desafio.b
}
