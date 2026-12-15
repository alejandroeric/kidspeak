import { z } from 'zod'
import { cabeceras, dependencias, responder, usuarioMiembro } from '../_deno/servidor.ts'
import { EJERCICIO_DE_UNIDAD } from '../_shared/contenido/esquemas.ts'
import { ayudaNueva } from '../_shared/unidad/ayuda.ts'

// POST { ejercicio, ayudasDadas } → una ayuda más para "¿No entendí?", ya controlada.

const PEDIDO = z.object({
  ejercicio: EJERCICIO_DE_UNIDAD,
  ayudasDadas: z.array(z.string().max(400)).max(10).default([]),
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras(req) })
  if (req.method !== 'POST') return responder(req, { error: 'Solo POST.' }, 405)

  const usuario = await usuarioMiembro(req)
  if (!usuario) return responder(req, { error: 'Sin acceso.' }, 401)

  const pedido = PEDIDO.safeParse(await req.json().catch(() => null))
  if (!pedido.success) return responder(req, { error: 'Pedido inválido.' }, 400)

  return responder(req, await ayudaNueva(pedido.data, dependencias(usuario.id)))
})
