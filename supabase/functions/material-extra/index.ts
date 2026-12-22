import { z } from 'zod'
import { cabeceras, clienteServidor, dependencias, responder, usuarioMiembro } from '../_deno/servidor.ts'
import { ID_TEMA, MATERIAL_EXTRA } from '../_shared/contenido/esquemas.ts'
import { BASE_EXTRA, materialExtra } from '../_shared/unidad/extra.ts'

// POST { perfilId, unidadId } o { perfilId, base } → ejercicios y preguntas nuevos para repasar un tema terminado.
// unidadId: un tema cargado; todo sale de la unidad guardada. base: uno de los temas escritos a mano, que están
// en la app y no en la base de datos. Se arma una sola vez por tema: si ya está, se devuelve lo guardado.

const PEDIDO = z.union([
  z.object({ perfilId: z.string().uuid(), unidadId: z.string().uuid() }),
  z.object({
    perfilId: z.string().uuid(),
    base: BASE_EXTRA.refine((b) => ID_TEMA.safeParse(b.tema.id).success, 'no es un tema escrito a mano'),
  }),
])
/** Un tema escrito a mano entero ocupa unos 15 KB. */
const LARGO_MAXIMO = 60_000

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
  const { perfilId } = pedido.data

  // El perfil y la unidad tienen que ser suyos (la RLS del cliente del usuario lo garantiza).
  const { data: perfil } = await usuario.cliente.from('perfiles').select('id').eq('id', perfilId).maybeSingle()
  if (!perfil) return responder(req, { error: 'Perfil no encontrado.' }, 404)

  let unidadId: string | null = null
  let base: z.infer<typeof BASE_EXTRA>
  let deLaTarea: { textoExtraido?: string; vocabulario?: string[] } = {}
  if ('unidadId' in pedido.data) {
    const { data: fila } = await usuario.cliente
      .from('study_units')
      .select('id, unidad, vocabulario, texto_extraido')
      .eq('id', pedido.data.unidadId)
      .eq('perfil_id', perfilId)
      .maybeSingle()
    if (!fila) return responder(req, { error: 'Unidad no encontrada.' }, 404)
    const guardada = BASE_EXTRA.safeParse(fila.unidad)
    if (!guardada.success) return responder(req, { error: 'La unidad no tiene ejercicios propios.' }, 400)
    unidadId = fila.id
    base = guardada.data
    deLaTarea = { textoExtraido: fila.texto_extraido ?? '', vocabulario: fila.vocabulario ?? [] }
  } else {
    base = pedido.data.base
  }

  const servidor = clienteServidor()
  const consulta = servidor.from('material_extra').select('id, contenido, intentos').eq('perfil_id', perfilId).eq('tema', base.tema.id)
  const { data: fila, error: noSeLeyo } = await (unidadId ? consulta.eq('unidad_id', unidadId) : consulta.is('unidad_id', null)).maybeSingle()
  // Sin saber si ya se pidió, no se gasta.
  if (noSeLeyo) return responder(req, { estado: 'error', motivo: 'otro' }, 500)
  const material = MATERIAL_EXTRA.safeParse(fila?.contenido)

  const resultado = await materialExtra(
    {
      base,
      ...deLaTarea,
      marca: unidadId ? unidadId.slice(0, 8) : base.tema.id,
      previo: fila && { material: material.success ? material.data : { ejercicios: [], preguntas: [] }, intentos: fila.intentos },
    },
    dependencias(usuario.id),
  )
  if (resultado.estado !== 'listo') return responder(req, resultado)

  if (resultado.guardar) {
    const cambios = { contenido: resultado.material, intentos: resultado.intentos }
    const { error } = fila
      ? await servidor.from('material_extra').update(cambios).eq('id', fila.id)
      : await servidor
          .from('material_extra')
          .insert({ adulto_id: usuario.id, perfil_id: perfilId, unidad_id: unidadId, tema: base.tema.id, ...cambios })
    if (error) return responder(req, { estado: 'error', motivo: 'otro' }, 500)
  }
  return responder(req, { estado: 'listo', material: resultado.material })
})
