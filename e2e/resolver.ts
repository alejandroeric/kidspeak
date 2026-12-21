import { readdirSync, readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import type { EjercicioDeUnidad, Unidad } from '../supabase/functions/_shared/contenido/esquemas.ts'

// Resuelve los ejercicios que aparecen en pantalla como lo haría la alumna: mira lo que se ve,
// busca de qué ejercicio se trata (de la unidad o del contenido preparado) y toca la respuesta.

type Ejercicio = EjercicioDeUnidad

const PREPARADOS: Ejercicio[] = readdirSync('content/ejercicios').flatMap((f) => JSON.parse(readFileSync(`content/ejercicios/${f}`, 'utf-8')))

const igual = (a: string, b: string) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase()
const mismos = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

/** Lo que muestra el ejercicio actual, leído de la pantalla. */
async function leer(page: Page) {
  return page.evaluate(() => {
    const textos = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].map((e) => e.innerText.trim())
    const oracion = document.querySelector<HTMLElement>('section[aria-labelledby="consigna"] p[lang="en"]')
    return {
      consigna: document.getElementById('consigna')?.innerText ?? '',
      opciones: textos('[aria-label="Opciones"] button'),
      oracion: oracion ? oracion.innerText.replace('espacio en blanco', '___').trim() : '',
      bloques: [...document.querySelectorAll<HTMLElement>('button[data-bloque]')].map((b) => b.querySelector('span')!.innerText.trim()),
      palabras: textos('[aria-label="Palabras de la oración"] button'),
    }
  })
}

export function crearResolvedor(unidad: Unidad) {
  const todos = [...unidad.ejercicios, ...PREPARADOS]

  async function cual(page: Page): Promise<Ejercicio> {
    const v = await leer(page)
    const e = todos.find((x) => {
      if (x.tipo === 'completar') return v.opciones.length > 0 && igual(x.oracion, v.oracion)
      if (x.tipo === 'ordenar')
        return (
          v.bloques.length > 0 &&
          mismos(
            x.bloques.map((b) => b.texto),
            v.bloques,
          )
        )
      return (
        v.palabras.length > 0 &&
        mismos(
          x.palabras,
          v.palabras.map((p) => p.replace(/, esta está bien$/, '')),
        )
      )
    })
    if (!e) throw new Error(`No reconozco el ejercicio en pantalla: ${JSON.stringify(v)}`)
    return e
  }

  /** Toca opciones equivocadas (para que algo vaya al cuaderno), una por cada vez. Solo en "Completá". */
  async function equivocarse(page: Page, veces = 1) {
    const e = await cual(page)
    if (e.tipo !== 'completar') return false
    for (const mala of e.opciones.filter((o) => !e.respuestas.includes(o)).slice(0, veces)) {
      await page.getByRole('group', { name: 'Opciones' }).getByRole('button', { name: mala, exact: true }).click()
      await expect(page.getByRole('status').filter({ hasText: 'Casi' })).toBeVisible()
    }
    return true
  }

  async function resolver(page: Page) {
    const e = await cual(page)
    if (e.tipo === 'completar') {
      const buena = e.respuestas.find((r) => e.opciones.includes(r))!
      await page.getByRole('group', { name: 'Opciones' }).getByRole('button', { name: buena, exact: true }).click()
    } else if (e.tipo === 'ordenar') {
      for (const b of e.bloques)
        await page
          .getByRole('button', { name: new RegExp(`^${escapar(b.texto)} \\S+, tocá para ponerlo`) })
          .first()
          .click()
      await page.getByRole('button', { name: 'Comprobar la oración' }).click()
    } else {
      await page.getByRole('group', { name: 'Palabras de la oración' }).getByRole('button').nth(e.indiceError).click()
      await page.getByRole('group', { name: '¿Cómo va bien?' }).getByRole('button', { name: e.correccion, exact: true }).click()
    }
    // Al acertar, el foco va solo a "Siguiente" (teclado).
    await expect(page.getByRole('button', { name: 'Siguiente', exact: true })).toBeFocused()
    await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  }

  return { resolver, equivocarse }
}

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
