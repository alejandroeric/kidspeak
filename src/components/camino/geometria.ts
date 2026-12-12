// Geometría del mapa de camino, en % del contenedor (lienzo 0–100).

export type Punto = { x: number; y: number }

/** Las estaciones avanzan por un eje y alternan de lado en el otro, para que el camino serpentee. */
export function posiciones(n: number): { horizontal: Punto[]; vertical: Punto[] } {
  const horizontal: Punto[] = []
  const vertical: Punto[] = []
  for (let i = 0; i < n; i++) {
    const avance = ((i + 0.5) / n) * 100
    const vaiven = i % 2 === 0 ? 34 : 66
    horizontal.push({ x: avance, y: vaiven })
    vertical.push({ x: vaiven, y: avance })
  }
  return { horizontal, vertical }
}

/** Curvas en S entre estaciones consecutivas, con los controles a mitad del eje de avance. */
export function rutaSuave(puntos: Punto[], eje: 'x' | 'y'): string {
  if (puntos.length === 0) return ''
  let d = `M ${puntos[0].x} ${puntos[0].y}`
  for (let i = 1; i < puntos.length; i++) {
    const a = puntos[i - 1]
    const b = puntos[i]
    if (eje === 'x') {
      const mx = (a.x + b.x) / 2
      d += ` C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`
    } else {
      const my = (a.y + b.y) / 2
      d += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`
    }
  }
  return d
}
