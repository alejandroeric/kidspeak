import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'

// Pasos que comparten los recorridos.

const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf-8')
const NORMAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

/** En cada pantalla, axe revisa la accesibilidad. */
export async function revisarAccesibilidad(page: Page, pantalla: string) {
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

/** Resuelve la cuenta del candado y entra al modo adulto. */
export async function pasarCandado(page: Page) {
  const cuenta = page.getByLabel(/¿Cuánto es \d+ × \d+\?/)
  const [, a, b] = (await page.getByText(/¿Cuánto es \d+ × \d+\?/).innerText()).match(/(\d+) × (\d+)/)!
  await cuenta.fill(String(Number(a) * Number(b)))
  await page.getByRole('button', { name: 'Entrar al modo adulto' }).click()
}

/** El adulto pasa el candado y crea el perfil de "Pupi". */
export async function crearPerfil(page: Page) {
  await page.goto('/')
  await pasarCandado(page)
  await revisarAccesibilidad(page, 'perfil nuevo')
  await page.getByLabel('Apodo').fill('Pupi')
  await page.getByLabel('Fecha de nacimiento').fill('2017-05-10')
  await page.getByRole('button', { name: 'Crear perfil' }).click()
}
