// Temas con la Misión terminada, en esta compu. Sirve para el aviso suave de "conviene antes".
// Lo detallado (cada intento) va a la nube en kidspeak.intentos.

const clave = (perfilId: string) => `ea-temas-hechos-${perfilId}`

export function leerTemasHechos(perfilId: string): string[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(clave(perfilId)) ?? '[]')
    return Array.isArray(datos) ? (datos as string[]) : []
  } catch {
    return []
  }
}

export function marcarTemaHecho(perfilId: string, tema: string): string[] {
  const hechos = [...new Set([...leerTemasHechos(perfilId), tema])]
  localStorage.setItem(clave(perfilId), JSON.stringify(hechos))
  return hechos
}
