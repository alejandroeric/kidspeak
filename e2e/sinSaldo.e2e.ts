import { expect, test } from '@playwright/test'
import { unidadDePrueba } from '../supabase/functions/_shared/unidad/deprueba.ts'
import { crearPerfil, pasarCandado, revisarAccesibilidad } from './pasos.ts'
import { prepararSupabase } from './supabaseFalso.ts'

// La IA se queda sin saldo: la alumna se entera de que no es su culpa, y el adulto, de cómo arreglarlo.

test('sin saldo en la IA: avisa a la alumna y explica en el Modo adulto', async ({ page }, info) => {
  await prepararSupabase(page, unidadDePrueba())
  await page.route('**/functions/v1/armar-unidad', (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fallback()
      : route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { estado: 'error', motivo: 'sin-saldo' } }),
  )
  await crearPerfil(page)

  await page.getByRole('button', { name: 'Cargar mi tarea' }).click()
  await page.getByLabel('Texto de la tarea').fill('Complete with can.')
  await page.getByRole('button', { name: 'Armar mi Misión' }).click()
  await expect(page.getByRole('heading', { name: 'Hoy no puedo leer tareas' })).toBeVisible()
  await revisarAccesibilidad(page, 'sin saldo (alumna)')
  await page.screenshot({ path: info.outputPath('alumna.png') })

  // El aviso queda guardado: sigue ahí aunque se vuelva a abrir la app.
  await page.reload()
  await page.getByRole('button', { name: 'Modo adulto' }).click()
  await pasarCandado(page)
  await expect(page.getByRole('heading', { name: 'La IA se quedó sin saldo' })).toBeVisible()
  await revisarAccesibilidad(page, 'sin saldo (adulto)')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('adulto.png') })
})
