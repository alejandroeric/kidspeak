import { expect, test } from '@playwright/test'
import { unidadDePrueba } from '../supabase/functions/_shared/unidad/deprueba.ts'
import { crearPerfil, pasarCandado, pegarStickers, revisarAccesibilidad } from './pasos.ts'
import { prepararSupabase } from './supabaseFalso.ts'

// Una tarea cargada antes de las pistas en dos escalones: el adulto la rehace con el mismo nivel.

test('el adulto rehace una tarea vieja para que tenga las pistas nuevas', async ({ page }, info) => {
  const unidad = unidadDePrueba()
  for (const e of unidad.ejercicios) delete e.pistaEjemplo
  await prepararSupabase(page, unidad)
  const pedidos: unknown[] = []
  await page.route('**/functions/v1/cambiar-nivel', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    pedidos.push(route.request().postDataJSON())
    // La fila guardada pasa a tener los ejercicios nuevos, como en el servidor.
    unidad.ejercicios = unidadDePrueba().ejercicios
    return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        estado: 'lista',
        unidadId: 'unidad-e2e',
        tema: unidad.tema.id,
        nivel: unidad.tema.nivel,
        origen: 'generado',
        vocabulario: unidad.tema.vocabulario,
        textoExtraido: '',
        unidad,
        claveCache: 'e2e',
      },
    })
  })
  await crearPerfil(page)

  await page.getByRole('button', { name: 'Cargar mi tarea' }).click()
  await page.getByLabel('Texto de la tarea').fill('Complete with can.')
  await page.getByRole('button', { name: 'Armar mi Misión' }).click()
  await expect(page.getByRole('dialog', { name: '¡Ganaste un sticker!' })).toBeVisible()
  await pegarStickers(page)
  await page.getByRole('button', { name: 'Volver al inicio' }).click()

  await page.getByRole('button', { name: 'Modo adulto' }).click()
  await pasarCandado(page)
  await page.getByRole('button', { name: /^Modificar Can/ }).click()
  const rehacer = page.getByRole('button', { name: 'Rehacer los ejercicios' })
  await expect(rehacer).toBeEnabled()
  await revisarAccesibilidad(page, 'rehacer los ejercicios')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await rehacer.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('rehacer.png') })

  await rehacer.click()
  await expect(page.getByText(/^Listo: los ejercicios son nuevos y van de más fáciles a más difíciles\./)).toBeVisible()
  expect(pedidos).toEqual([{ unidadId: 'unidad-e2e', nivel: unidad.tema.nivel }])

  // Ya tiene las pistas nuevas: con el mismo nivel no queda nada que rehacer.
  await page.getByRole('button', { name: /^Modificar Can/ }).click()
  await expect(page.getByRole('button', { name: 'Armar con este nivel' })).toBeDisabled()
})
