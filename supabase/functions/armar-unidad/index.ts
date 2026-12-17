import { z } from 'zod'
import { cabeceras, clienteServidor, dependencias, responder, usuarioMiembro } from '../_deno/servidor.ts'
import { NIVEL } from '../_shared/contenido/esquemas.ts'
import { armarUnidad } from '../_shared/unidad/armar.ts'

// POST { perfilId, imagenesBase64: [...], texto, nivel? } → arma la unidad de lo que cargó la alumna.
// Si queda lista, la guarda en study_units (solo el servidor puede escribir ahí).

const PEDIDO = z
  .object({
    perfilId: z.string().uuid(),
    // Fotos comprimidas en el navegador (lado mayor 1600 px): hasta 4, de ~2 MB cada una como mucho.
    imagenesBase64: z.array(z.string().max(2_800_000)).max(4).default([]),
    texto: z.string().max(6000).default(''),
    // El nivel que eligió el adulto; si no viene, el del tema ("como viene la tarea").
    nivel: NIVEL.optional(),
  })
  .refine((p) => p.imagenesBase64.length > 0 || p.texto.trim().length > 0, 'hace falta una foto o un texto')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras(req) })
  if (req.method !== 'POST') return responder(req, { error: 'Solo POST.' }, 405)

  const usuario = await usuarioMiembro(req)
  if (!usuario) return responder(req, { error: 'Sin acceso.' }, 401)

  const pedido = PEDIDO.safeParse(await req.json().catch(() => null))
  if (!pedido.success) return responder(req, { error: 'Pedido inválido.' }, 400)
  const { perfilId, imagenesBase64, texto, nivel } = pedido.data

  // El perfil tiene que ser suyo (la RLS del cliente del usuario lo garantiza).
  const { data: perfil } = await usuario.cliente.from('perfiles').select('id, apodo').eq('id', perfilId).maybeSingle()
  if (!perfil) return responder(req, { error: 'Perfil no encontrado.' }, 404)

  const resultado = await armarUnidad({ imagenesBase64, texto, apodo: perfil.apodo, nivel }, dependencias(usuario.id))
  if (resultado.estado !== 'lista') return responder(req, resultado)

  const { data: guardada, error } = await clienteServidor()
    .from('study_units')
    .upsert(
      {
        adulto_id: usuario.id,
        perfil_id: perfil.id,
        tema: resultado.tema,
        nivel: resultado.nivel,
        origen: resultado.origen,
        vocabulario: resultado.vocabulario,
        texto_extraido: resultado.textoExtraido,
        unidad: resultado.unidad ?? {},
        clave_cache: resultado.claveCache,
      },
      { onConflict: 'perfil_id,clave_cache' },
    )
    .select('id')
    .single()
  if (error) return responder(req, { estado: 'error', motivo: 'otro' }, 500)
  return responder(req, { ...resultado, unidadId: guardada.id })
})
