import type { SupabaseClient } from '@supabase/supabase-js'
import { PREFERENCIAS_INICIALES, type Nivel, type Perfil, type Preferencias } from '@/perfil/perfil'
import type { FuentePerfiles } from './repositorioPerfiles'
import type { FuenteIntentos, Intento } from './repositorioIntentos'

// Traduce entre la tabla kidspeak.perfiles (snake_case) y el Perfil de la app.

type FilaPerfil = {
  id: string
  apodo: string
  fecha_nacimiento: string
  grado: number
  nivel_escuchar: Nivel
  nivel_hablar: Nivel
  nivel_leer: Nivel
  nivel_escribir: Nivel
  intereses: string[]
  preferencias: Partial<Preferencias>
  actualizado_en: string
}

const COLUMNAS =
  'id, apodo, fecha_nacimiento, grado, nivel_escuchar, nivel_hablar, nivel_leer, nivel_escribir, intereses, preferencias, actualizado_en'

export function filaAPerfil(fila: FilaPerfil): Perfil {
  return {
    id: fila.id,
    apodo: fila.apodo,
    fechaNacimiento: fila.fecha_nacimiento,
    grado: fila.grado,
    niveles: {
      escuchar: fila.nivel_escuchar,
      hablar: fila.nivel_hablar,
      leer: fila.nivel_leer,
      escribir: fila.nivel_escribir,
    },
    intereses: fila.intereses,
    preferencias: { ...PREFERENCIAS_INICIALES, ...fila.preferencias },
    actualizadoEn: new Date(fila.actualizado_en).toISOString(),
  }
}

export function perfilAFila(perfil: Perfil): FilaPerfil {
  return {
    id: perfil.id,
    apodo: perfil.apodo.trim(),
    fecha_nacimiento: perfil.fechaNacimiento,
    grado: perfil.grado,
    nivel_escuchar: perfil.niveles.escuchar,
    nivel_hablar: perfil.niveles.hablar,
    nivel_leer: perfil.niveles.leer,
    nivel_escribir: perfil.niveles.escribir,
    intereses: perfil.intereses,
    preferencias: perfil.preferencias,
    actualizado_en: perfil.actualizadoEn,
  }
}

export function crearFuenteSupabase(cliente: SupabaseClient<any, any, any>): FuentePerfiles {
  return {
    async traer() {
      const { data, error } = await cliente.from('perfiles').select(COLUMNAS)
      if (error) throw error
      return (data as FilaPerfil[]).map(filaAPerfil)
    },
    async subir(perfil) {
      // adulto_id lo completa la base con auth.uid(); RLS controla que sea el dueño.
      const { error } = await cliente.from('perfiles').upsert(perfilAFila(perfil))
      if (error) throw error
    },
  }
}

export function intentoAFila(i: Intento) {
  return {
    id: i.id,
    perfil_id: i.perfilId,
    ejercicio_id: i.ejercicioId,
    tema: i.tema,
    estacion: i.estacion,
    acierto_primer_intento: i.aciertoPrimerIntento,
    intentos: i.intentos,
    pistas_usadas: i.pistasUsadas,
    resuelto: i.resuelto,
    creado_en: i.creadoEn,
  }
}

export function crearFuenteIntentosSupabase(cliente: SupabaseClient<any, any, any>): FuenteIntentos {
  return {
    async subir(intentos) {
      // ignoreDuplicates: si un intento ya había subido (corte a mitad de camino), se saltea.
      const { error } = await cliente.from('intentos').upsert(intentos.map(intentoAFila), { ignoreDuplicates: true })
      if (error) throw error
    },
  }
}
