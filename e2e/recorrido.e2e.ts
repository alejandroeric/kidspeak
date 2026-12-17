import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { unidadDePrueba } from '../supabase/functions/_shared/unidad/deprueba.ts'
import { crearResolvedor } from './resolver.ts'
import { prepararSupabase } from './supabaseFalso.ts'

// El recorrido principal de punta a punta, en un navegador de verdad:
// el adulto crea el perfil, la alumna carga la tarea, hace la Misión entera (con un error a propósito)
// y al día siguiente lo repasa en su cuaderno. En cada pantalla, axe revisa la accesibilidad.

const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf-8')
const NORMAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

async function revisarAccesibilidad(page: Page, pantalla: string) {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: AXE })
  const problemas = await page.evaluate(async (normas) => {
    const axe = (
      window as unknown as { axe: { run: (d: Document, o: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }
    ).axe
    const r = await axe.run(document, { runOnly: { type: 'tag', values: normas } })
    return r.violations.map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(', ')}`,
    )
  }, NORMAS)
  expect(problemas, `accesibilidad en "${pantalla}"`).toEqual([])
}

const visible = (page: Page, nombre: string) => page.getByRole('button', { name: nombre, exact: true }).isVisible()

test('de la tarea al cuaderno: perfil, Misión completa y repaso al día siguiente', async ({ page }) => {
  const unidad = unidadDePrueba()
  const { resolver, equivocarse } = crearResolvedor(unidad)
  await page.clock.install({ time: new Date('2026-12-01T15:00:00-03:00') })
  const registro = await prepararSupabase(page, unidad)

  // 1. El adulto pasa el candado y crea el perfil.
  await page.goto('/')
  const cuenta = page.getByLabel(/¿Cuánto es \d+ × \d+\?/)
  const [, a, b] = (await page.getByText(/¿Cuánto es \d+ × \d+\?/).innerText()).match(/(\d+) × (\d+)/)!
  await cuenta.fill(String(Number(a) * Number(b)))
  await page.getByRole('button', { name: 'Entrar al modo adulto' }).click()
  await revisarAccesibilidad(page, 'perfil nuevo')
  await page.getByLabel('Apodo').fill('Pupi')
  await page.getByLabel('Fecha de nacimiento').fill('2017-05-10')
  await page.getByRole('button', { name: 'Crear perfil' }).click()

  // 2. Inicio.
  await expect(page.getByRole('heading', { name: '¡Hola, Pupi!' })).toBeVisible()
  await revisarAccesibilidad(page, 'inicio')

  // 3. Carga la tarea; el servidor (de mentira) devuelve la unidad armada.
  await page.getByRole('button', { name: 'Cargar mi tarea' }).click()
  await revisarAccesibilidad(page, 'cargar la tarea')
  await page.getByLabel('Texto de la tarea').fill("Complete with can or can't: Birds ___ fly.")
  await page.getByRole('button', { name: 'Armar mi Misión' }).click()
  await expect(page.getByRole('heading', { name: /^Misión:/ })).toBeVisible()
  expect(registro.tareasLeidas).toHaveLength(1)
  await revisarAccesibilidad(page, 'Misión: Explorá')

  // 4. Las 6 estaciones. El primer ejercicio sale mal a propósito: va al cuaderno.
  let seEquivoco = false
  const revisadas = new Set<string>()
  for (let paso = 0; paso < 80; paso++) {
    if (await visible(page, 'Terminar la Misión')) {
      await page.getByRole('button', { name: 'Terminar la Misión' }).click()
      break
    }
    if (await visible(page, 'Ir a las preguntas')) {
      await revisarAccesibilidad(page, 'cuento')
      await page.getByRole('button', { name: 'Ir a las preguntas' }).click()
      for (const [i, p] of unidad.cuento!.preguntas.entries()) {
        const correcta = p.tipo === 'opciones' ? p.opciones[p.correcta] : p.verdadera ? 'True' : 'False'
        await page
          .getByRole('group', { name: 'Respuestas' })
          .getByRole('button', { name: new RegExp(`^${correcta}`) })
          .click()
        await page.getByRole('button', { name: i === unidad.cuento!.preguntas.length - 1 ? 'Terminé el cuento' : 'Siguiente pregunta' }).click()
      }
      continue
    }
    const hayEjercicio = await page.locator('section[aria-labelledby="consigna"]').isVisible()
    if (hayEjercicio) {
      const consigna = await page.locator('#consigna').innerText()
      if (!revisadas.has(consigna)) {
        revisadas.add(consigna)
        await revisarAccesibilidad(page, `ejercicio: ${consigna}`)
      }
      if (!seEquivoco) seEquivoco = await equivocarse(page)
      await resolver(page)
      continue
    }
    const siguiente = page.getByRole('button', { name: /^(Siguiente ejemplo|Seguir)$/ }).first()
    await siguiente.click()
  }
  expect(seEquivoco).toBe(true)

  // 5. De vuelta en el inicio: el tema quedó hecho y el cuaderno espera a mañana.
  await expect(page.getByRole('heading', { name: '¡Hola, Pupi!' })).toBeVisible()
  await expect(page.getByText('Hoy no toca nada. Lo que practicaste vuelve en unos días.')).toBeVisible()

  // 6. Al día siguiente toca repasar lo que costó.
  await page.clock.setSystemTime(new Date('2026-12-02T15:00:00-03:00'))
  await page.reload()
  await expect(page.getByText(/Hoy tenés \d+ cosas? para repasar/)).toBeVisible()
  await page.getByRole('button', { name: 'Repasar ahora' }).click()
  await revisarAccesibilidad(page, 'cuaderno')
  for (let paso = 0; paso < 20 && !(await page.getByRole('heading', { name: '¡Listo por hoy!' }).isVisible()); paso++) await resolver(page)
  await expect(page.getByRole('heading', { name: '¡Listo por hoy!' })).toBeVisible()
  await page.getByRole('region', { name: '¡Listo por hoy!' }).getByRole('button', { name: 'Volver al inicio' }).click()
  await expect(page.getByText('Hoy no toca nada. Lo que practicaste vuelve en unos días.')).toBeVisible()
})
