import { expect, test, type Page } from '@playwright/test'
import { unidadDePrueba } from '../supabase/functions/_shared/unidad/deprueba.ts'
import { crearPerfil, pegarStickers, revisarAccesibilidad } from './pasos.ts'
import { prepararSupabase } from './supabaseFalso.ts'

// Repasar un tema ya terminado: la primera vez se juega con lo de siempre mientras el material nuevo se pide por
// detrás; la siguiente ya salen los ejercicios y las preguntas nuevas. Si la IA falla, no se ve ningún cartel.

const CORS = { 'Access-Control-Allow-Origin': '*' }

/** Carga la tarea, vuelve al inicio y deja el tema como terminado. */
async function conTemaTerminado(page: Page) {
  await crearPerfil(page)
  await page.getByRole('button', { name: 'Cargar mi tarea' }).click()
  await page.getByLabel('Texto de la tarea').fill('Complete with can.')
  await page.getByRole('button', { name: 'Armar mi Misión' }).click()
  await expect(page.getByRole('dialog', { name: '¡Ganaste un sticker!' })).toBeVisible()
  await pegarStickers(page)
  await page.getByRole('button', { name: 'Volver al inicio' }).click()
  await page.evaluate(() => {
    const perfil = Object.keys(localStorage)
      .find((k) => k.startsWith('ea-unidades-'))!
      .slice('ea-unidades-'.length)
    localStorage.setItem(`ea-temas-hechos-${perfil}`, '["can"]')
  })
  await page.reload()
}

const abrirTema = (page: Page) => page.getByRole('region', { name: 'Mis temas' }).getByRole('button', { name: /Can/ }).first().click()

async function primeraPregunta(page: Page) {
  await page.getByRole('button', { name: /Cuento/ }).click()
  await page.getByRole('button', { name: 'Ir a las preguntas' }).click()
}

test('al repasar un tema terminado, la segunda vez trae ejercicios y preguntas nuevos', async ({ page }, info) => {
  const unidad = unidadDePrueba()
  await prepararSupabase(page, unidad)
  const nuevos = unidadDePrueba().ejercicios.map((e, i) => ({
    ...e,
    id: `extra-e2e-${i + 1}`,
    traduccion: `Nueva: ${e.traduccion}`,
    ...(e.tipo === 'completar' && { oracion: `Today ${e.oracion}` }),
  }))
  const preguntas = [unidad.cuento!.preguntas.map((p) => (p.tipo === 'opciones' ? { ...p, pregunta: `Brand new: ${p.pregunta}` } : p))]
  const pedidos: unknown[] = []
  let guardado: object[] = []
  let contestar = () => {}
  const permiso = new Promise<void>((r) => (contestar = r))
  await page.route('**/functions/v1/material-extra', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    pedidos.push(route.request().postDataJSON())
    await permiso
    const contenido = { ejercicios: nuevos, preguntas }
    guardado = [{ id: 'extra-1', unidad_id: 'unidad-e2e', tema: 'can', intentos: 1, contenido }]
    return route.fulfill({ headers: CORS, json: { estado: 'listo', material: contenido } })
  })
  await page.route('**/rest/v1/material_extra*', (route) =>
    route.request().method() === 'OPTIONS' ? route.fallback() : route.fulfill({ headers: CORS, json: guardado }),
  )
  await conTemaTerminado(page)
  expect(pedidos).toEqual([]) // la primera vez que hace un tema no se pide nada

  // Primer repaso: juega con lo de siempre, sin esperar al servidor.
  await abrirTema(page)
  await primeraPregunta(page)
  await expect(page.getByText(/^Pregunta 1 de 5/)).toBeVisible()
  await expect(page.getByText(/Brand new/)).toHaveCount(0)
  expect(pedidos).toEqual([{ perfilId: expect.any(String), unidadId: 'unidad-e2e' }])

  // Llega el material mientras juega: lo que tiene en pantalla no cambia.
  const releido = page.waitForResponse('**/rest/v1/material_extra*')
  contestar()
  await releido
  await expect(page.getByText(/Brand new/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Volver al inicio' }).click()

  // Segundo repaso: todo nuevo, y no se vuelve a pedir.
  await abrirTema(page)
  await primeraPregunta(page)
  await expect(page.getByText(/^Brand new/)).toBeVisible()
  await revisarAccesibilidad(page, 'pregunta nueva')
  await page.screenshot({ path: info.outputPath('pregunta-nueva.png'), fullPage: true })
  await page.getByRole('button', { name: /Practicá con ayuda/ }).click()
  await expect(page.locator('#consigna')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('ejercicio-nuevo.png'), fullPage: true })
  expect(pedidos).toHaveLength(1)
})

test('si la IA falla al pedir el material, el repaso sigue como siempre y no insiste', async ({ page }) => {
  await prepararSupabase(page, unidadDePrueba())
  let pedidos = 0
  await page.route('**/functions/v1/material-extra', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    pedidos++
    return route.fulfill({ headers: CORS, json: { estado: 'error', motivo: 'sin-saldo' } })
  })
  await conTemaTerminado(page)
  for (let vez = 0; vez < 2; vez++) {
    await abrirTema(page)
    await primeraPregunta(page)
    await expect(page.getByText(/^Pregunta 1 de 5/)).toBeVisible()
    await expect(page.getByText(/salió mal|saldo/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Volver al inicio' }).click()
  }
  expect(pedidos).toBe(1)
})
