import { expect, test } from '@playwright/test'
import { unidadDePrueba } from '../supabase/functions/_shared/unidad/deprueba.ts'
import { crearPerfil, pegarStickers, revisarAccesibilidad } from './pasos.ts'
import { prepararSupabase } from './supabaseFalso.ts'

// "Practicá cómo suena" con un micrófono simulado por el navegador (pita una vez por segundo):
// graba de verdad, compara, y lo que no le salió se repasa al día siguiente en el cuaderno.

test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] },
})

test('se graba, compara y lo que no le salió vuelve en el cuaderno', async ({ page }, info) => {
  await page.clock.install({ time: new Date('2026-12-01T15:00:00-03:00') })
  await prepararSupabase(page, unidadDePrueba())
  // Sin reconocedor: en cada navegador da distinto, y acá se prueba el camino de las caritas.
  await page.addInitScript(() => Reflect.deleteProperty(window, 'SpeechRecognition'))
  // La función que escribe trabalenguas, simulada: contesta cuando la prueba lo dice.
  const pedidos: unknown[] = []
  let filas: object[] = []
  let contestar = () => {}
  const permiso = new Promise<void>((r) => (contestar = r))
  await page.route('**/functions/v1/trabalenguas', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    pedidos.push(route.request().postDataJSON())
    await permiso
    const contenido = [
      { texto: 'This is their other brother.', traduccion: 'Este es su otro hermano.', sonido: 'th-sonora' },
      { texto: 'The happy hen is here at home.', traduccion: 'La gallina contenta está acá en casa.', sonido: 'h-aspirada' },
      { texto: 'She is a shy fish in a shop.', traduccion: 'Ella es una pez tímida en una tienda.', sonido: 'sh' },
      { texto: 'Three thin things are thick.', traduccion: 'Tres cosas flacas son gruesas.', sonido: 'th-suave' },
    ]
    filas = [{ tema: 'to-be', intentos: 1, contenido }]
    return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { estado: 'listo', trabalenguas: contenido } })
  })
  await page.route('**/rest/v1/trabalenguas*', (route) =>
    route.request().method() === 'OPTIONS' ? route.fallback() : route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: filas }),
  )
  await page.goto('/')
  await crearPerfil(page)

  await page.getByRole('button', { name: 'Practicar', exact: true }).click()
  // Palabras y frases del primer tema: nada se sale de la pantalla y la última también pregunta cómo le salió.
  await revisarAccesibilidad(page, 'elegir qué decir')
  await page.screenshot({ path: info.outputPath('elegir.png'), fullPage: true })
  await page.getByRole('region', { name: 'Palabras y frases de un tema' }).getByRole('button').first().click()
  await expect(page.getByText('Palabra 1 de 6')).toBeVisible()
  await page.getByRole('button', { name: 'Elegir otra' }).click()

  // Al elegir el tema se pidieron sus trabalenguas (una sola vez): mientras llegan se avisa y después aparecen.
  await expect(page.getByText(/Katy está escribiendo trabalenguas/)).toBeVisible()
  contestar()
  await expect(page.getByRole('button', { name: /4 trabalenguas de este tema/ })).toBeVisible()
  await expect(page.getByText(/Katy está escribiendo/)).toHaveCount(0)
  await revisarAccesibilidad(page, 'trabalenguas del tema')
  await page.screenshot({ path: info.outputPath('trabalenguas-lista.png'), fullPage: true })
  await page.getByRole('button', { name: /4 trabalenguas de este tema/ }).click()
  await expect(page.getByText('Trabalenguas 1 de 3')).toBeVisible()
  await page.screenshot({ path: info.outputPath('trabalenguas.png'), fullPage: true })
  await page.getByRole('button', { name: 'Elegir otra' }).click()
  expect(pedidos).toEqual([expect.objectContaining({ tema: 'to-be', nivel: 'preA1' })])

  await page.getByRole('button', { name: /She sees six shiny shells/ }).click()
  await expect(page.getByRole('group', { name: '¿Cómo te salió?' })).toBeHidden()
  await page.getByRole('button', { name: 'Grabarme' }).click()
  await expect(page.getByText('Estoy grabando: ¡hablá ahora!')).toBeVisible()
  await page.waitForTimeout(1500) // que entre al menos un pitido
  await revisarAccesibilidad(page, 'grabando')
  await page.screenshot({ path: info.outputPath('grabando.png'), fullPage: true })
  await page.getByRole('button', { name: 'Parar' }).click()
  await expect(page.getByText('¡Listo, ya te grabé!')).toBeVisible()
  await expect(page.getByText(/no puede corregirte/)).toBeVisible()
  await revisarAccesibilidad(page, 'grabada')
  await page.screenshot({ path: info.outputPath('grabada.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // Su grabación se puede escuchar: las ondas se prenden y se apagan solas cuando termina.
  const escucharme = page.getByRole('button', { name: 'Escucharme' })
  await escucharme.click()
  await expect(escucharme).toHaveAttribute('data-sonando', 'true')
  await expect(escucharme).toHaveAttribute('data-sonando', 'false', { timeout: 10_000 })

  await page.getByRole('button', { name: 'No me salió' }).click()
  // Su primer día y su primera grabación: dos stickers (aunque no le haya salido).
  expect(await pegarStickers(page)).toEqual(['sticker_dia1', 'sticker_microfono'])
  await expect(page.getByText(/Guardé en tu cuaderno/)).toContainText('She sees six shiny shells.')

  // Al día siguiente, el cuaderno se lo hace decir.
  await page.clock.setSystemTime(new Date('2026-12-02T15:00:00-03:00'))
  await page.reload()
  await expect(page.getByText(/Hoy tenés 1 cosa para repasar/)).toBeVisible()
  await page.getByRole('button', { name: 'Repasar ahora' }).click()
  await expect(page.getByRole('heading', { name: 'Decí este trabalenguas' })).toBeVisible()
  await page.getByRole('button', { name: 'Grabarme' }).click()
  await page.getByRole('button', { name: 'Parar' }).click()
  await revisarAccesibilidad(page, 'cuaderno: decir')
  await page.screenshot({ path: info.outputPath('cuaderno.png'), fullPage: true })
  await page.getByRole('button', { name: 'Me salió bien' }).click()
  await expect(page.getByRole('heading', { name: '¡Listo por hoy!' })).toBeVisible()
  // Se grabó otra vez, le salió el trabalenguas y repasó todo.
  expect(await pegarStickers(page)).toEqual(['sticker_microfono2_katy', 'trabalenguas_primer', 'sticker_repaso'])
})
