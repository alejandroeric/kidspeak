import { expect, test, type Page } from '@playwright/test'
import { unidadDePrueba } from '../supabase/functions/_shared/unidad/deprueba.ts'
import { crearPerfil, pegarStickers, revisarAccesibilidad } from './pasos.ts'
import { crearResolvedor } from './resolver.ts'
import { prepararSupabase } from './supabaseFalso.ts'

// El recorrido principal de punta a punta, en un navegador de verdad:
// el adulto crea el perfil, la alumna carga la tarea, hace la Misión entera (con dos errores a propósito, para ver las pistas)
// y al día siguiente lo repasa en su cuaderno, ganando stickers en el camino. En cada pantalla, axe revisa la accesibilidad.

const visible = (page: Page, nombre: string) => page.getByRole('button', { name: nombre, exact: true }).isVisible()

test('de la tarea al cuaderno: perfil, Misión completa y repaso al día siguiente', async ({ page }, info) => {
  const unidad = unidadDePrueba()
  const { resolver, equivocarse } = crearResolvedor(unidad)
  await page.clock.install({ time: new Date('2026-12-01T15:00:00-03:00') })
  const registro = await prepararSupabase(page, unidad)

  // 1. El adulto pasa el candado y crea el perfil.
  await crearPerfil(page)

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
  // Su primera tarea: Katy festeja el primer sticker.
  await expect(page.getByRole('dialog', { name: '¡Ganaste un sticker!' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pegarlo en mi álbum' })).toBeFocused()
  await revisarAccesibilidad(page, 'festejo de un sticker')
  await page.screenshot({ path: info.outputPath('festejo.png'), fullPage: true })
  const ganados = await pegarStickers(page)
  await revisarAccesibilidad(page, 'Misión: Explorá')

  // 4. Las 6 estaciones. El primer ejercicio sale mal a propósito: va al cuaderno.
  let seEquivoco = false
  let pasoSinResolver = false
  const revisadas = new Set<string>()
  for (let paso = 0; paso < 80; paso++) {
    ganados.push(...(await pegarStickers(page)))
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
      if (!seEquivoco) {
        // Dos errores: la pista (adónde mirar) y después un ejemplo parecido ya resuelto.
        seEquivoco = await equivocarse(page, 2)
        if (seEquivoco) {
          await expect(page.getByText('Pista:')).toBeVisible()
          await expect(page.getByText('Mirá este parecido:')).toBeVisible()
          // El ejemplo y el panel de Katy aparecen con un fundido: axe mide los colores cuando ya terminó.
          const opacidad = (texto: string) => page.getByText(texto).evaluate((el) => getComputedStyle(el.closest('[style]') ?? el).opacity)
          await expect.poll(() => opacidad('¿Qué parte no entendiste?')).toBe('1')
          await expect.poll(() => opacidad('Mirá este parecido:')).toBe('1')
          await revisarAccesibilidad(page, 'pista en dos escalones')
          await page.screenshot({ path: info.outputPath('pista.png'), fullPage: true })
        }
      }
      // En "Probá sola" no hay ayudas: una la pasa sin resolver, y antes de seguir ve cómo iba.
      if (!pasoSinResolver && !(await visible(page, '¿No entendí?')) && (await equivocarse(page))) {
        pasoSinResolver = true
        await page.getByRole('button', { name: 'Pasar al siguiente' }).click()
        await expect(page.getByText('Mirá, va así:')).toBeVisible()
        await revisarAccesibilidad(page, 'respuesta al pasar')
        await page.screenshot({ path: info.outputPath('respuesta.png') })
        await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
        continue
      }
      await resolver(page)
      // Al pasar de ejercicio la pantalla se queda en la consigna: no vuelve al camino.
      if (await page.getByText(/^Ejercicio [2-9] de/).isVisible()) await expect(page.locator('#consigna')).toBeInViewport()
      continue
    }
    const siguiente = page.getByRole('button', { name: /^(Siguiente ejemplo|Seguir)$/ }).first()
    await siguiente.click()
  }
  expect(seEquivoco && pasoSinResolver).toBe(true)

  // 5. De vuelta en el inicio: el sticker de la Misión, el tema quedó hecho y el cuaderno espera a mañana.
  await expect(page.getByRole('heading', { name: '¡Hola, Pupi!' })).toBeVisible()
  ganados.push(...(await pegarStickers(page)))
  expect(ganados).toEqual(expect.arrayContaining(['sticker2_tarea', 'sticker_dia1', 'sticker_cuento', 'mision_lograda4']))
  await expect(page.getByText('Hoy no toca nada. Lo que practicaste vuelve en unos días.')).toBeVisible()

  // 5b. Los juegos: el tema de su tarea, los fijos y la mezcla. Juega con el de la tarea.
  await page.getByRole('button', { name: 'Jugar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mezcla de todo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'De tus tareas' })).toBeVisible()
  await revisarAccesibilidad(page, 'elegí un tema')
  await page.screenshot({ path: info.outputPath('temas-juegos.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: /^Can/ }).click()
  await expect(page.getByRole('heading', { name: 'Elegí un juego' })).toBeVisible()
  await revisarAccesibilidad(page, 'elegí un juego')
  await page.getByRole('button', { name: /^Memoria/ }).click()
  await page.getByRole('button', { name: 'Carta 1, boca abajo' }).click()
  await page.getByRole('button', { name: 'Carta 2, boca abajo' }).click()
  await revisarAccesibilidad(page, 'Memoria')
  await page.screenshot({ path: info.outputPath('memoria.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  await page.getByRole('button', { name: /^Atrapá la palabra/ }).click()
  const palabras = page
    .getByRole('list')
    .filter({ has: page.getByRole('button') })
    .last()
    .getByRole('button')
  for (let i = 0; i < 4 && !(await page.getByText(/^¡Atrapada!/).isVisible()); i++) {
    await palabras.nth(i).click()
    if (i === 0 && !(await page.getByText(/^¡Atrapada!/).isVisible())) {
      await expect(page.getByText(/^Esa no va\./)).toBeVisible()
      await revisarAccesibilidad(page, 'Atrapá: pista')
      await page.screenshot({ path: info.outputPath('atrapa.png'), fullPage: true })
    }
  }
  await expect(page.getByText(/^¡Atrapada!/)).toBeVisible()
  await page.getByRole('button', { name: 'Volver', exact: true }).click()
  await page.getByRole('button', { name: /^Escuchá y tocá/ }).click()
  await expect(page.getByText('Palabra 1 de 8')).toBeVisible()
  await revisarAccesibilidad(page, 'Escuchá y tocá')
  await page.screenshot({ path: info.outputPath('escucha.png'), fullPage: true })
  await page.getByRole('button', { name: 'Volver al inicio' }).click()
  await expect(page.getByRole('heading', { name: '¡Hola, Pupi!' })).toBeVisible()

  // 6. Al día siguiente toca repasar lo que costó.
  await page.clock.setSystemTime(new Date('2026-12-02T15:00:00-03:00'))
  await page.reload()
  await expect(page.getByText(/Hoy tenés \d+ cosas? para repasar/)).toBeVisible()
  await page.getByRole('button', { name: 'Repasar ahora' }).click()
  await expect(page.getByText('Estás repasando:')).toBeVisible()
  await revisarAccesibilidad(page, 'cuaderno')
  for (let paso = 0; paso < 20 && !(await page.getByRole('heading', { name: '¡Listo por hoy!' }).isVisible()); paso++) await resolver(page)
  await expect(page.getByRole('heading', { name: '¡Listo por hoy!' })).toBeVisible()
  // Repasó todo: otro sticker.
  expect(await pegarStickers(page)).toEqual(['sticker_repaso'])
  await page.getByRole('region', { name: '¡Listo por hoy!' }).getByRole('button', { name: 'Volver al inicio' }).click()
  await expect(page.getByText('Hoy no toca nada. Lo que practicaste vuelve en unos días.')).toBeVisible()

  // 7. El álbum: los que ganó a color con su texto, los que faltan con la pista, y dos días practicados.
  const total = ganados.length + 1
  await expect(page.getByText(`Tenés ${total} stickers.`)).toBeVisible()
  await page.getByRole('button', { name: 'Ver mi álbum' }).click()
  await expect(page.getByRole('heading', { name: 'Mi álbum de stickers' })).toBeVisible()
  await expect(page.getByText(new RegExp(`^Tenés ${total} de \\d+ stickers\\.$`))).toBeVisible()
  await expect(page.getByText('Practicaste 2 días.')).toBeVisible()
  await expect(page.getByText('You read a story in English!')).toBeVisible()
  await expect(page.getByText('¡Leíste un cuento en inglés!')).toBeVisible()
  await expect(page.getByText('Practicá 7 días')).toBeVisible()
  await revisarAccesibilidad(page, 'álbum')
  await page.screenshot({ path: info.outputPath('album.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByRole('heading', { name: '¡Hola, Pupi!' })).toBeVisible()
})
