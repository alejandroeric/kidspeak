// Perfil de la alumna: tipos, valores por defecto, validación y cálculos (los hace el código).
import type { IdiomaKaty } from '@/voz/catalogo'

export const NIVELES = ['preA1', 'A1', 'A2', 'B1'] as const
export type Nivel = (typeof NIVELES)[number]

export const NOMBRE_NIVEL: Record<Nivel, string> = {
  preA1: 'Inicial (Starters)',
  A1: 'Básico (Movers)',
  A2: 'Intermedio (Flyers)',
  B1: 'Avanzado (Preliminary)',
}

export const HABILIDADES = ['escuchar', 'hablar', 'leer', 'escribir'] as const
export type Habilidad = (typeof HABILIDADES)[number]

export const INTERESES = [
  'animales',
  'espacio',
  'deportes',
  'música',
  'cocina',
  'dibujo',
  'naturaleza',
  'juegos',
  'baile',
  'dinosaurios',
] as const

export type Preferencias = {
  /** Voz de la compu para el inglés, cuando no hay audio grabado. */
  voz: 'en-US' | 'en-GB'
  /** En qué idioma habla Katy. "ambos": primero en inglés y después en castellano. */
  idiomaKaty: IdiomaKaty
  velocidad: 'normal' | 'lenta'
  bajoEstimulo: boolean
  letraGrande: boolean
  /** Reloj del Entrenamiento Rápido del cuaderno, en minutos. 0: sin reloj (hasta 6 ejercicios). */
  relojRepaso: RelojRepaso
}

export const OPCIONES_RELOJ = [0, 3, 5, 10] as const
export type RelojRepaso = (typeof OPCIONES_RELOJ)[number]

export type Perfil = {
  id: string
  apodo: string
  /** AAAA-MM-DD */
  fechaNacimiento: string
  grado: number
  niveles: Record<Habilidad, Nivel>
  intereses: string[]
  preferencias: Preferencias
  /** ISO 8601. Con la copia local, gana el cambio más reciente. */
  actualizadoEn: string
}

export const PREFERENCIAS_INICIALES: Preferencias = {
  voz: 'en-US',
  idiomaKaty: 'ambos',
  velocidad: 'normal',
  bajoEstimulo: false,
  letraGrande: false,
  relojRepaso: 0,
}

export type DatosPerfil = Omit<Perfil, 'id' | 'actualizadoEn'>

export function perfilVacio(): DatosPerfil {
  return {
    apodo: '',
    fechaNacimiento: '',
    grado: 1,
    niveles: { escuchar: 'preA1', hablar: 'preA1', leer: 'preA1', escribir: 'preA1' },
    intereses: [],
    preferencias: { ...PREFERENCIAS_INICIALES },
  }
}

/** Edad en años cumplidos a la fecha `hoy`. */
export function calcularEdad(fechaNacimiento: string, hoy: Date = new Date()): number {
  const [a, m, d] = fechaNacimiento.split('-').map(Number)
  let edad = hoy.getFullYear() - a
  const mes = hoy.getMonth() + 1
  if (mes < m || (mes === m && hoy.getDate() < d)) edad -= 1
  return edad
}

export type ErroresPerfil = Partial<Record<'apodo' | 'fechaNacimiento' | 'grado' | 'intereses', string>>

/** Devuelve los errores en lenguaje claro; objeto vacío si está todo bien. */
export function validarPerfil(datos: DatosPerfil, hoy: Date = new Date()): ErroresPerfil {
  const errores: ErroresPerfil = {}
  const apodo = datos.apodo.trim()
  if (apodo.length === 0) errores.apodo = 'Escribí cómo querés que la app la llame.'
  else if (apodo.length > 30) errores.apodo = 'El apodo puede tener hasta 30 letras.'

  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fechaNacimiento)) {
    errores.fechaNacimiento = 'Elegí la fecha de nacimiento.'
  } else {
    const edad = calcularEdad(datos.fechaNacimiento, hoy)
    if (Number.isNaN(edad) || edad < 4 || edad > 14) {
      errores.fechaNacimiento = 'La fecha tiene que corresponder a una edad de primaria (entre 4 y 14 años).'
    }
  }

  if (!Number.isInteger(datos.grado) || datos.grado < 1 || datos.grado > 7) {
    errores.grado = 'Elegí un grado entre 1.º y 7.º.'
  }
  if (datos.intereses.length > 12) errores.intereses = 'Elegí hasta 12 intereses.'
  return errores
}
