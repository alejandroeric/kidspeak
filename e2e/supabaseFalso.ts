import type { Page, Route } from '@playwright/test'
import type { Unidad } from '../supabase/functions/_shared/contenido/esquemas.ts'

// Un Supabase de mentira para el recorrido: la prueba contesta todo lo que la app le pide
// (sesión, tablas y la función que lee la tarea). Nada sale a internet ni usa la IA.
// La app es la de siempre: no tiene ningún modo especial para pruebas.

export const USUARIO = '00000000-0000-4000-8000-00000000e2e0'
const ORIGEN = 'https://e2e.supabase.co'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Expose-Headers': 'content-range',
}

/** Lo que la prueba puede mirar después: qué se pidió armar. */
export type Registro = { tareasLeidas: string[] }

export async function prepararSupabase(page: Page, unidad: Unidad): Promise<Registro> {
  const registro: Registro = { tareasLeidas: [] }
  let fila: object | null = null

  // Sesión abierta, como si el adulto ya hubiera entrado con el código del mail. Vence en un año: no se renueva.
  await page.addInitScript((usuario) => {
    const vence = Math.floor(Date.now() / 1000) + 365 * 24 * 3600
    localStorage.setItem(
      'sb-e2e-auth-token',
      JSON.stringify({
        access_token: 'token-de-prueba',
        refresh_token: 'renovar-de-prueba',
        token_type: 'bearer',
        expires_in: 365 * 24 * 3600,
        expires_at: vence,
        user: { id: usuario, aud: 'authenticated', role: 'authenticated', email: 'adulto@ejemplo.com', app_metadata: {}, user_metadata: {} },
      }),
    )
  }, USUARIO)

  const json = (route: Route, cuerpo: unknown, status = 200) =>
    route.fulfill({ status, headers: { ...CORS, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })

  await page.route(`${ORIGEN}/**`, async (route) => {
    const pedido = route.request()
    const url = new URL(pedido.url())
    if (pedido.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })

    if (url.pathname === '/functions/v1/armar-unidad') {
      const { texto } = pedido.postDataJSON() as { texto: string }
      registro.tareasLeidas.push(texto)
      fila = {
        id: 'unidad-e2e',
        tema: unidad.tema.id,
        nivel: unidad.tema.nivel,
        origen: 'generado',
        texto_extraido: texto,
        unidad,
        creado_en: '2026-12-01T12:00:00Z',
      }
      return json(route, {
        estado: 'lista',
        unidadId: 'unidad-e2e',
        tema: unidad.tema.id,
        nivel: unidad.tema.nivel,
        origen: 'generado',
        vocabulario: unidad.tema.vocabulario,
        textoExtraido: texto,
        unidad,
        claveCache: 'e2e',
      })
    }
    if (url.pathname.startsWith('/auth/v1/user')) return json(route, { id: USUARIO, aud: 'authenticated', email: 'adulto@ejemplo.com' })
    if (url.pathname.startsWith('/rest/v1/')) {
      const tabla = url.pathname.slice('/rest/v1/'.length)
      if (pedido.method() !== 'GET') return route.fulfill({ status: 201, headers: CORS, body: '' })
      if (tabla === 'miembros') return json(route, [{ usuario_id: USUARIO }])
      if (tabla === 'study_units') return json(route, fila ? [fila] : [])
      return json(route, [])
    }
    return json(route, {})
  })

  return registro
}
