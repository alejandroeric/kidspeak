import { describe, expect, it } from 'vitest'
import { filaAPerfil, perfilAFila } from '@/storage/fuenteSupabase'
import { nuevoDesafio, respuestaCorrecta } from './candado'
import { calcularEdad, perfilVacio, validarPerfil, type Perfil } from './perfil'

const hoy = new Date(2026, 11, 12) // 12 de diciembre de 2026

describe('calcularEdad', () => {
  it('cuenta años cumplidos', () => {
    expect(calcularEdad('2016-05-01', hoy)).toBe(10)
  })
  it('si el cumpleaños todavía no llegó este año, resta uno', () => {
    expect(calcularEdad('2016-12-13', hoy)).toBe(9)
    expect(calcularEdad('2016-12-12', hoy)).toBe(10)
  })
})

describe('validarPerfil', () => {
  const valido = { ...perfilVacio(), apodo: 'Lu', fechaNacimiento: '2016-05-01', grado: 4 }

  it('un perfil completo no tiene errores', () => {
    expect(validarPerfil(valido, hoy)).toEqual({})
  })
  it('pide apodo y fecha', () => {
    const errores = validarPerfil({ ...valido, apodo: '  ', fechaNacimiento: '' }, hoy)
    expect(errores.apodo).toBeDefined()
    expect(errores.fechaNacimiento).toBeDefined()
  })
  it('rechaza edades fuera de primaria y grados inválidos', () => {
    expect(validarPerfil({ ...valido, fechaNacimiento: '2024-01-01' }, hoy).fechaNacimiento).toBeDefined()
    expect(validarPerfil({ ...valido, grado: 8 }, hoy).grado).toBeDefined()
  })
  it('limita el apodo a 30 letras', () => {
    expect(validarPerfil({ ...valido, apodo: 'a'.repeat(31) }, hoy).apodo).toBeDefined()
  })
})

describe('candado del modo adulto', () => {
  it('arma una multiplicación con números en rango', () => {
    expect(nuevoDesafio(() => 0)).toEqual({ a: 6, b: 12 })
    expect(nuevoDesafio(() => 0.999)).toEqual({ a: 9, b: 19 })
  })
  it('acepta solo el resultado exacto', () => {
    const d = { a: 7, b: 13 }
    expect(respuestaCorrecta(d, '91')).toBe(true)
    expect(respuestaCorrecta(d, ' 91 ')).toBe(true)
    expect(respuestaCorrecta(d, '90')).toBe(false)
    expect(respuestaCorrecta(d, '9a1')).toBe(false)
    expect(respuestaCorrecta(d, '')).toBe(false)
  })
})

describe('traducción con la tabla de Supabase', () => {
  it('ida y vuelta conserva el perfil', () => {
    const perfil: Perfil = {
      ...perfilVacio(),
      id: 'p1',
      apodo: 'Lu',
      fechaNacimiento: '2016-05-01',
      grado: 4,
      niveles: { escuchar: 'A1', hablar: 'preA1', leer: 'A1', escribir: 'preA1' },
      intereses: ['animales'],
      actualizadoEn: '2026-12-12T10:00:00.000Z',
    }
    expect(filaAPerfil(perfilAFila(perfil))).toEqual(perfil)
  })
  it('normaliza la fecha que devuelve Postgres y completa preferencias faltantes', () => {
    const fila = { ...perfilAFila({ ...perfilVacio(), id: 'p1', actualizadoEn: '' }), actualizado_en: '2026-12-12T10:00:00+00:00', preferencias: {} }
    const perfil = filaAPerfil(fila)
    expect(perfil.actualizadoEn).toBe('2026-12-12T10:00:00.000Z')
    expect(perfil.preferencias.voz).toBe('en-US')
  })
})
