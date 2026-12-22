import { z } from 'zod'
import { cabeceras, clienteServidor, dependencias, responder, usuarioMiembro } from '../_deno/servidor.ts'
import { NIVEL } from '../_shared/contenido/esquemas.ts'
import { armarTrabalenguas, LISTA_TRABALENGUAS } from '../_shared/unidad/trabalenguas.ts'

// POST { perfilId, tema, nivel, vocabulario, yaExisten } → trabalenguas de un tema para "Practicá cómo suena".
// Se arman una sola vez por perfil y tema: si ya están, se devuelve lo guardado.

const PEDIDO = z.object({
  perfilId: z.string().uuid(),
  tema: z.string().min(1).max(40),
  nivel: NIVEL,
  vocabulario: z.array(z.string().max(40)).max(40),
  yaExisten: z.array(z.string().max(80)).max(20),
})
const LARGO_MAXIMO = 6_000

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras(req) })
  if (req.method !== 'POST') return responder(req, { error: 'Solo POST.' }, 405)

  const usuario = await usuarioMiembro(req)
  if (!usuario) return responder(req, { error: 'Sin acceso.' }, 401)

  const cuerpo = await req.text()
  if (cuerpo.length > LARGO_MAXIMO) return responder(req, { error: 'Pedido demasiado largo.' }, 413)
  let datos: unknown = null
  try {
    datos = JSON.parse(cuerpo)
  } catch {
    // Queda null: pedido inválido.
  }
  const pedido = PEDIDO.safeParse(datos)
  if (!pedido.success) return responder(req, { error: 'Pedido inválido.' }, 400)
  const { perfilId, ...resto } = pedido.data

  // El perfil tiene que ser suyo (la RLS del cliente del usuario lo garantiza).
  const { data: perfil } = await usuario.cliente.from('perfiles').select('id').eq('id', perfilId).maybeSingle()
  if (!perfil) return responder(req, { error: 'Perfil no encontrado.' }, 404)

  const tabla = clienteServidor().from('trabalenguas')
  const { data: fila, error: noSeLeyo } = await tabla.select('id, contenido, intentos').eq('perfil_id', perfilId).eq('tema', resto.tema).maybeSingle()
  // Sin saber si ya se pidieron, no se gasta.
  if (noSeLeyo) return responder(req, { estado: 'error', motivo: 'otro' }, 500)
  const guardados = LISTA_TRABALENGUAS.safeParse(fila?.contenido)

  const resultado = await armarTrabalenguas(
    { ...resto, previo: fila && { trabalenguas: guardados.success ? guardados.data : [], intentos: fila.intentos } },
    dependencias(usuario.id),
  )
  if (resultado.estado !== 'listo') return responder(req, resultado)

  if (resultado.guardar) {
    const cambios = { contenido: resultado.trabalenguas, intentos: resultado.intentos }
    const { error } = fila
      ? await tabla.update(cambios).eq('id', fila.id)
      : await tabla.insert({ adulto_id: usuario.id, perfil_id: perfilId, tema: resto.tema, ...cambios })
    if (error) return responder(req, { estado: 'error', motivo: 'otro' }, 500)
  }
  return responder(req, { estado: 'listo', trabalenguas: resultado.trabalenguas })
})
