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

/** Cuando el tema cambia (por ejemplo, otro nivel), su Misión vuelve a empezar. */
export function desmarcarTemaHecho(perfilId: string, tema: string): void {
  localStorage.setItem(clave(perfilId), JSON.stringify(leerTemasHechos(perfilId).filter((t) => t !== tema)))
}

/** Cuántas veces se repasó un tema ya terminado, en esta compu: cada una trae los ejercicios en otro orden. */
export function anotarVuelta(perfilId: string, tema: string): number {
  const lugar = `ea-vueltas-${perfilId}`
  let vueltas: Record<string, number> = {}
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(lugar) ?? '{}')
    if (datos && typeof datos === 'object' && !Array.isArray(datos)) vueltas = datos as Record<string, number>
  } catch {
    // Dato roto: se empieza de cero.
  }
  const n = (Number(vueltas[tema]) || 0) + 1
  localStorage.setItem(lugar, JSON.stringify({ ...vueltas, [tema]: n }))
  return n
}
