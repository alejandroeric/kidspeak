// Genera la voz de Katy con ElevenLabs. Se corre a mano, nunca en la CI.
// La clave se lee de .env (ELEVENLABS_API_KEY) y nunca se imprime.
//
//   node --env-file=.env scripts/katy-voz/katy-voz.mjs credito
//   node --env-file=.env scripts/katy-voz/katy-voz.mjs voces            (busca voces argentinas)
//   node --env-file=.env scripts/katy-voz/katy-voz.mjs muestras <id1> <id2> <id3>
//   node --env-file=.env scripts/katy-voz/katy-voz.mjs voces "<filtros>" <archivo-salida>   (otra búsqueda)
//   node --env-file=.env scripts/katy-voz/katy-voz.mjs generar <idVoz> [archivo-de-frases] [carpeta]
//
// Los audios quedan en public/audio/<carpeta>/<es|en>/<id>.mp3 (carpeta por defecto: katy). Una frase
// puede traer solo "es" o solo "en". Se puede volver a correr: los que ya existen no se generan de
// nuevo (no se gasta crédito dos veces).

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const API = 'https://api.elevenlabs.io/v1'
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const AUDIO = join(RAIZ, 'public', 'audio')
const MUESTRAS = join(RAIZ, 'scripts', 'katy-voz', 'muestras')
const MODELO = process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2'

const clave = process.env.ELEVENLABS_API_KEY
if (!clave) {
  console.error('Falta ELEVENLABS_API_KEY en .env')
  process.exit(1)
}

async function pedir(ruta, opciones = {}) {
  const r = await fetch(`${API}${ruta}`, { ...opciones, headers: { 'xi-api-key': clave, ...(opciones.headers ?? {}) } })
  if (!r.ok) throw new Error(`${r.status} ${ruta}: ${(await r.text()).slice(0, 300)}`)
  return r
}

async function credito() {
  const s = await (await pedir('/user/subscription')).json()
  const quedan = s.character_limit - s.character_count
  const reinicio = s.next_character_count_reset_unix ? new Date(s.next_character_count_reset_unix * 1000).toISOString().slice(0, 10) : '¿?'
  console.log(JSON.stringify({ plan: s.tier, usados: s.character_count, limite: s.character_limit, quedan, reinicio }))
  return quedan
}

async function voces(filtros, archivo = 'voces-candidatas.json') {
  const consultas = filtros ? [filtros] : ['accent=argentine&language=es', 'language=es&search=argentina', 'language=es&search=argentino', 'language=es&locale=es-AR']
  const vistas = new Map()
  for (const q of consultas) {
    try {
      const { voices } = await (await pedir(`/shared-voices?page_size=100&gender=female&${q}`)).json()
      for (const v of voices ?? []) vistas.set(v.voice_id, v)
    } catch (e) {
      console.error('consulta fallida:', q, e.message)
    }
  }
  const lista = [...vistas.values()].map((v) => ({
    id: v.voice_id,
    nombre: v.name,
    acento: v.accent,
    idioma: v.language,
    locale: v.locale,
    edad: v.age,
    uso: v.use_case,
    descriptivo: v.descriptive,
    usos: v.cloned_by_count,
    descripcion: (v.description ?? '').slice(0, 160),
    publico: v.public_owner_id,
  }))
  writeFileSync(join(RAIZ, 'scripts', 'katy-voz', archivo), JSON.stringify(lista, null, 2))
  console.log(`${lista.length} voces encontradas (scripts/katy-voz/${archivo})`)
}

async function decir(idVoz, texto, destino) {
  const r = await pedir(`/text-to-speech/${idVoz}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: texto,
      model_id: MODELO,
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  })
  mkdirSync(dirname(destino), { recursive: true })
  writeFileSync(destino, Buffer.from(await r.arrayBuffer()))
}

/** Las voces de la biblioteca pública hay que sumarlas a la cuenta antes de usarlas. */
async function asegurarVoz(idVoz) {
  try {
    await pedir(`/voices/${idVoz}`)
    return idVoz
  } catch {
    const carpeta = join(RAIZ, 'scripts', 'katy-voz')
    const candidatas = readdirSync(carpeta)
      .filter((a) => a.startsWith('voces-') && a.endsWith('.json'))
      .flatMap((a) => JSON.parse(readFileSync(join(carpeta, a), 'utf8')))
    const v = candidatas.find((c) => c.id === idVoz)
    if (!v) throw new Error(`No encuentro la voz ${idVoz}`)
    await pedir(`/voices/add/${v.publico}/${idVoz}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_name: `Katy - ${v.nombre}` }),
    })
    return idVoz
  }
}

async function muestras(ids) {
  const texto = { es: '¡Hola! Soy Katy. ¡Muy bien, seguí así! Ahora probá vos sola.', en: "Hi! I'm Katy. Very good, keep going!" }
  for (const id of ids) {
    await asegurarVoz(id)
    for (const idioma of ['es', 'en']) await decir(id, texto[idioma], join(MUESTRAS, `${id}-${idioma}.mp3`))
    console.log('muestra lista:', id)
  }
}

async function generar(idVoz, archivo = 'frases.json', carpeta = 'katy') {
  const SALIDA = join(AUDIO, carpeta)
  const frases = JSON.parse(readFileSync(join(RAIZ, 'scripts', 'katy-voz', archivo), 'utf8'))
  const idiomasDe = (f) => ['es', 'en'].filter((idioma) => f[idioma])
  const pendientes = frases.flatMap((f) =>
    idiomasDe(f).map((idioma) => ({ ...f, idioma, texto: f[idioma], destino: join(SALIDA, idioma, `${f.id}.mp3`) })),
  ).filter((p) => !existsSync(p.destino))
  const caracteres = pendientes.reduce((n, p) => n + p.texto.length, 0)
  const quedan = await credito()
  console.log(`Pendientes: ${pendientes.length} audios, ${caracteres} caracteres`)
  if (caracteres > quedan) throw new Error('No alcanza el crédito: no genero nada')
  await asegurarVoz(idVoz)
  for (const p of pendientes) {
    await decir(idVoz, p.texto, p.destino)
    process.stdout.write('.')
  }
  // Índice para la app: id → textos y archivos.
  const indice = Object.fromEntries(
    frases.map((f) => [
      f.id,
      { momento: f.momento, es: f.es, en: f.en, archivos: Object.fromEntries(idiomasDe(f).map((i) => [i, `audio/${carpeta}/${i}/${f.id}.mp3`])) },
    ]),
  )
  // El índice lo usa la app (src/voz/catalogo.ts); los mp3 quedan en public/ y se piden de a uno.
  const rutaIndice = join(RAIZ, 'src', 'voz', `audios-${carpeta}.json`)
  const previo = existsSync(rutaIndice) ? JSON.parse(readFileSync(rutaIndice, 'utf8')) : {}
  writeFileSync(rutaIndice, JSON.stringify({ ...previo, ...indice }, null, 2))
  console.log(`\nListo. ${pendientes.length} audios nuevos.`)
  await credito()
}

const [comando, ...args] = process.argv.slice(2)
const acciones = { credito, voces: () => voces(args[0], args[1]), muestras: () => muestras(args), generar: () => generar(args[0], args[1], args[2]) }
if (!acciones[comando]) {
  console.error('Comandos: credito | voces [filtros archivo] | muestras <ids…> | generar <idVoz> [archivo] [carpeta]')
  process.exit(1)
}
acciones[comando]().catch((e) => {
  console.error('Error:', e.message)
  process.exit(1)
})
