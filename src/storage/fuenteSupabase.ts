import type { SupabaseClient } from '@supabase/supabase-js'
import { PREFERENCIAS_INICIALES, type Nivel, type Perfil, type Preferencias } from '@/perfil/perfil'
import type { FuentePerfiles } from './repositorioPerfiles'
import type { FuenteIntentos, Intento } from './repositorioIntentos'
import { idDe, type ItemCuaderno } from '@/cuaderno/cuaderno'
import type { FuenteCuaderno } from './repositorioCuaderno'
import type { Fuente } from './repositorioSincronizado'
import { idDeAyuda, type AyudaQueSirve } from '@/katy/ayudasQueSirven'
import { idDeDia, idDeSticker, type DiaPracticado, type StickerGanado } from '@/stickers/logros'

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

// ---------- Cuaderno de repaso (kidspeak.cuaderno) ----------

type FilaCuaderno = {
  perfil_id: string
  tipo: ItemCuaderno['tipo']
  tema: string
  clave: string
  caja: number
  proximo: string
  aprendido: boolean
  ultimo_ejercicio: string
  actualizado_en: string
}

export function filaAItemCuaderno(f: FilaCuaderno): ItemCuaderno {
  return {
    id: idDe(f.perfil_id, f.tipo, f.tema, f.clave),
    perfilId: f.perfil_id,
    tipo: f.tipo,
    tema: f.tema,
    clave: f.clave,
    caja: f.caja,
    proximo: f.proximo,
    aprendido: f.aprendido,
    ultimoEjercicio: f.ultimo_ejercicio,
    actualizadoEn: new Date(f.actualizado_en).toISOString(),
  }
}

export function itemCuadernoAFila(i: ItemCuaderno): FilaCuaderno {
  return {
    perfil_id: i.perfilId,
    tipo: i.tipo,
    tema: i.tema,
    clave: i.clave,
    caja: i.caja,
    proximo: i.proximo,
    aprendido: i.aprendido,
    ultimo_ejercicio: i.ultimoEjercicio,
    actualizado_en: i.actualizadoEn,
  }
}

export function crearFuenteCuadernoSupabase(cliente: SupabaseClient<any, any, any>): FuenteCuaderno {
  return {
    async traer() {
      const { data, error } = await cliente
        .from('cuaderno')
        .select('perfil_id, tipo, tema, clave, caja, proximo, aprendido, ultimo_ejercicio, actualizado_en')
      if (error) throw error
      return (data as FilaCuaderno[]).map(filaAItemCuaderno)
    },
    async subir(items) {
      // adulto_id lo completa la base con auth.uid(); RLS controla que el perfil sea suyo.
      const { error } = await cliente.from('cuaderno').upsert(items.map(itemCuadernoAFila), { onConflict: 'perfil_id,tipo,tema,clave' })
      if (error) throw error
    },
  }
}

// ---------- Ayudas de Katy que le sirvieron (kidspeak.ayudas_que_sirven) ----------

type FilaAyuda = {
  perfil_id: string
  tema: string
  tipo_error: AyudaQueSirve['tipoError']
  escalon: AyudaQueSirve['escalon']
  veces: number
  actualizado_en: string
}

export const filaAAyuda = (f: FilaAyuda): AyudaQueSirve => ({
  id: idDeAyuda(f.perfil_id, f.tema, f.tipo_error, f.escalon),
  perfilId: f.perfil_id,
  tema: f.tema,
  tipoError: f.tipo_error,
  escalon: f.escalon,
  veces: f.veces,
  actualizadoEn: new Date(f.actualizado_en).toISOString(),
})

export const ayudaAFila = (a: AyudaQueSirve): FilaAyuda => ({
  perfil_id: a.perfilId,
  tema: a.tema,
  tipo_error: a.tipoError,
  escalon: a.escalon,
  veces: a.veces,
  actualizado_en: a.actualizadoEn,
})

export function crearFuenteAyudasSupabase(cliente: SupabaseClient<any, any, any>): Fuente<AyudaQueSirve> {
  return {
    async traer() {
      const { data, error } = await cliente.from('ayudas_que_sirven').select('perfil_id, tema, tipo_error, escalon, veces, actualizado_en')
      if (error) throw error
      return (data as FilaAyuda[]).map(filaAAyuda)
    },
    async subir(items) {
      const { error } = await cliente.from('ayudas_que_sirven').upsert(items.map(ayudaAFila), { onConflict: 'perfil_id,tema,tipo_error,escalon' })
      if (error) throw error
    },
  }
}

// ---------- Stickers ganados y días practicados (kidspeak.stickers, kidspeak.dias_practicados) ----------
// Solo se agregan filas: si ya estaba (otra compu lo subió antes), se saltea.

type FilaSticker = { perfil_id: string; sticker: string; actualizado_en: string }
type FilaDia = { perfil_id: string; dia: string; actualizado_en: string }

export const filaASticker = (f: FilaSticker): StickerGanado => ({
  id: idDeSticker(f.perfil_id, f.sticker),
  perfilId: f.perfil_id,
  sticker: f.sticker,
  actualizadoEn: new Date(f.actualizado_en).toISOString(),
})
export const stickerAFila = (s: StickerGanado): FilaSticker => ({ perfil_id: s.perfilId, sticker: s.sticker, actualizado_en: s.actualizadoEn })

export const filaADia = (f: FilaDia): DiaPracticado => ({
  id: idDeDia(f.perfil_id, f.dia),
  perfilId: f.perfil_id,
  dia: f.dia,
  actualizadoEn: new Date(f.actualizado_en).toISOString(),
})
export const diaAFila = (d: DiaPracticado): FilaDia => ({ perfil_id: d.perfilId, dia: d.dia, actualizado_en: d.actualizadoEn })

export function crearFuenteStickersSupabase(cliente: SupabaseClient<any, any, any>): Fuente<StickerGanado> {
  return {
    async traer() {
      const { data, error } = await cliente.from('stickers').select('perfil_id, sticker, actualizado_en')
      if (error) throw error
      return (data as FilaSticker[]).map(filaASticker)
    },
    async subir(items) {
      const { error } = await cliente.from('stickers').upsert(items.map(stickerAFila), { onConflict: 'perfil_id,sticker', ignoreDuplicates: true })
      if (error) throw error
    },
  }
}

export function crearFuenteDiasSupabase(cliente: SupabaseClient<any, any, any>): Fuente<DiaPracticado> {
  return {
    async traer() {
      const { data, error } = await cliente.from('dias_practicados').select('perfil_id, dia, actualizado_en')
      if (error) throw error
      return (data as FilaDia[]).map(filaADia)
    },
    async subir(items) {
      const { error } = await cliente.from('dias_practicados').upsert(items.map(diaAFila), { onConflict: 'perfil_id,dia', ignoreDuplicates: true })
      if (error) throw error
    },
  }
}
