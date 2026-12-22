import { z } from 'zod'
import { cabeceras, clienteServidor, dependencias, responder, usuarioMiembro } from '../_deno/servidor.ts'
import { NIVEL } from '../_shared/contenido/esquemas.ts'
import { rearmarConNivel } from '../_shared/unidad/armar.ts'

// POST { unidadId, nivel } → el adulto eligió otro nivel para un tema cargado: se vuelven a armar
// los ejercicios desde lo que se leyó de la tarea y se reemplaza la unidad guardada.

const PEDIDO = z.object({ unidadId: z.string().uuid(), nivel: NIVEL })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras(req) })
  if (req.method !== 'POST') return responder(req, { error: 'Solo POST.' }, 405)

  const usuario = await usuarioMiembro(req)
  if (!usuario) return responder(req, { error: 'Sin acceso.' }, 401)

  const pedido = PEDIDO.safeParse(await req.json().catch(() => null))
  if (!pedido.success) return responder(req, { error: 'Pedido inválido.' }, 400)
  const { unidadId, nivel } = pedido.data

  // La unidad y su perfil tienen que ser suyos (la RLS del cliente del usuario lo garantiza).
  const { data: fila } = await usuario.cliente
    .from('study_units')
    .select('id, perfil_id, tema, vocabulario, texto_extraido, clave_cache')
    .eq('id', unidadId)
    .maybeSingle()
  if (!fila) return responder(req, { error: 'Unidad no encontrada.' }, 404)
  const { data: perfil } = await usuario.cliente.from('perfiles').select('apodo').eq('id', fila.perfil_id).maybeSingle()
  if (!perfil) return responder(req, { error: 'Perfil no encontrado.' }, 404)

  const resultado = await rearmarConNivel(
    {
      tema: fila.tema,
      nivel,
      vocabulario: fila.vocabulario ?? [],
      textoExtraido: fila.texto_extraido ?? '',
      claveCache: fila.clave_cache,
      apodo: perfil.apodo,
    },
    dependencias(usuario.id),
  )
  if (resultado.estado !== 'lista') return responder(req, resultado)

  const { error } = await clienteServidor()
    .from('study_units')
    .update({ nivel: resultado.nivel, origen: 'generado', unidad: resultado.unidad ?? {} })
    .eq('id', fila.id)
    .eq('adulto_id', usuario.id)
  if (error) return responder(req, { estado: 'error', motivo: 'otro' }, 500)
  // El material extra era del cuento y los ejercicios anteriores: con los nuevos ya no sirve.
  await clienteServidor().from('material_extra').delete().eq('unidad_id', fila.id)
  return responder(req, { ...resultado, unidadId: fila.id })
})
