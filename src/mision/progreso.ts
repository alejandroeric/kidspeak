import type { IdTema } from '@/contenido'

// Temas con la Misión terminada, en esta compu. Sirve para el aviso suave de "conviene antes".
// Lo detallado (cada intento) va a la nube en kidspeak.intentos.

const clave = (perfilId: string) => `ea-temas-hechos-${perfilId}`

export function leerTemasHechos(perfilId: string): IdTema[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(clave(perfilId)) ?? '[]')
    return Array.isArray(datos) ? (datos as IdTema[]) : []
  } catch {
    return []
  }
}

export function marcarTemaHecho(perfilId: string, tema: IdTema): IdTema[] {
  const hechos = [...new Set([...leerTemasHechos(perfilId), tema])]
  localStorage.setItem(clave(perfilId), JSON.stringify(hechos))
  return hechos
}
