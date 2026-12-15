// Saca nombres propios del texto de la tarea ANTES de mandarlo a la IA y de guardarlo.
// Lo hace el código, no la IA. Dos reglas:
//   1. Los nombres conocidos (el apodo del perfil) se reemplazan siempre, estén donde estén.
//   2. Una palabra con mayúscula que no está al principio de la oración y no es una palabra que
//      va con mayúscula en inglés (I, días, meses, idiomas) se toma como nombre.
// Cada nombre se cambia siempre por el mismo nombre ficticio, así las oraciones siguen teniendo sentido.
// No es perfecto (un nombre al principio de la oración se escapa de la regla 2): por eso además
// se le pide a la IA que no devuelva nombres, y la foto nunca se guarda.

const FICTICIOS = ['Mia', 'Leo', 'Zoe', 'Max', 'Lola', 'Teo', 'Nina', 'Sam']

const VAN_CON_MAYUSCULA = new Set(
  [
    'i', "i'm", "i've", "i'll", "i'd", 'mr', 'mrs', 'miss', 'ms', 'ok', 'tv',
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
    'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
    'english', 'spanish', 'argentina', 'argentinian', 'england', 'british', 'american', 'christmas', 'easter',
    'katy', 'vichu', ...FICTICIOS.map((f) => f.toLowerCase()),
  ],
)

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function anonimizar(texto: string, nombresConocidos: string[] = []): string {
  const asignados = new Map<string, string>()
  const ficticio = (nombre: string) => {
    const clave = nombre.toLowerCase()
    if (!asignados.has(clave)) asignados.set(clave, FICTICIOS[asignados.size % FICTICIOS.length])
    return asignados.get(clave)!
  }

  let resultado = texto
  for (const nombre of nombresConocidos.map((n) => n.trim()).filter((n) => n.length >= 2)) {
    resultado = resultado.replace(new RegExp(`(?<![\\p{L}])${escapar(nombre)}(?![\\p{L}])`, 'giu'), () => ficticio(nombre))
  }

  // Palabra con mayúscula precedida por algo que no es inicio de oración (. ! ? : salto de línea).
  return resultado.replace(/(?<=[\p{L}\d,;'")]\s+)(\p{Lu}[\p{Ll}]+)/gu, (palabra) =>
    VAN_CON_MAYUSCULA.has(palabra.toLowerCase()) ? palabra : ficticio(palabra),
  )
}
