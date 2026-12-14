import type { IdTema, Tema } from './esquemas'

// Grafo de prerrequisitos: qué tema hay que saber antes de cuál.
// Lo usa la Misión: si falla la práctica con ayuda, agrega una estación del prerrequisito.

/** Todos los prerrequisitos de un tema, directos e indirectos, del más básico al más cercano. */
export function prerrequisitosDe(id: IdTema, temas: readonly Tema[]): IdTema[] {
  const porId = new Map(temas.map((t) => [t.id, t]))
  const resultado: IdTema[] = []
  const visitar = (actual: IdTema) => {
    for (const previo of porId.get(actual)?.prerrequisitos ?? []) {
      if (resultado.includes(previo)) continue
      visitar(previo)
      resultado.push(previo)
    }
  }
  visitar(id)
  return resultado
}

/** Orden de estudio que respeta los prerrequisitos. Si hay un ciclo, avisa cuál. */
export function ordenDeEstudio(temas: readonly Tema[]): IdTema[] {
  const porId = new Map(temas.map((t) => [t.id, t]))
  const listo = new Set<IdTema>()
  const enCamino = new Set<IdTema>()
  const orden: IdTema[] = []
  const visitar = (id: IdTema) => {
    if (listo.has(id)) return
    if (enCamino.has(id)) throw new Error(`Ciclo de prerrequisitos en ${id}`)
    const tema = porId.get(id)
    if (!tema) throw new Error(`Prerrequisito inexistente: ${id}`)
    enCamino.add(id)
    tema.prerrequisitos.forEach(visitar)
    enCamino.delete(id)
    listo.add(id)
    orden.push(id)
  }
  temas.forEach((t) => visitar(t.id))
  return orden
}
