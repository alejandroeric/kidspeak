// Cómo arranca la app con la sesión abierta. Sin internet, preguntarle a Supabase si la cuenta es
// miembro tarda unos 7 s (reintenta); si esta compu ya lo sabe, la app abre al toque con lo guardado
// y lo confirma por detrás.

export type PasosArranque = {
  /** Lo que respondió la última vez esta compu ('si', 'no' o nada). */
  recordado: boolean
  /** Pregunta a la base (o, sin internet, devuelve lo recordado). */
  verificar: () => Promise<boolean>
  /** Muestra la app con lo guardado en la compu. */
  abrir: () => Promise<void>
  /** La cuenta no es miembro: muestra el aviso. */
  negar: () => void
  /** Trae y sube lo de la nube. */
  sincronizar: () => Promise<void>
  /** false si el componente ya no está (cambió la cuenta o se cerró). */
  vigente: () => boolean
}

export async function arrancar(p: PasosArranque): Promise<void> {
  if (p.recordado) await p.abrir()
  const ok = await p.verificar()
  if (!p.vigente()) return
  if (!ok) return p.negar()
  if (!p.recordado) await p.abrir()
  if (p.vigente()) await p.sincronizar()
}
