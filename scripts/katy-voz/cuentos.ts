// Graba los cuentos preparados con la voz inglesa (Isabella) y guarda cuándo suena cada palabra,
// para el resaltado karaoke. Se corre a mano, nunca en la CI. La clave se lee de .env y no se imprime.
//
//   node --env-file=.env scripts/katy-voz/cuentos.ts
//
// Audios: public/audio/cuentos/<id>.mp3. Tiempos: src/voz/cuentos-tiempos.json, una entrada
// [inicio, fin] en segundos por cada palabra del cuento, en el orden de palabrasDe(). Los que ya
// existen no se graban de nuevo.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CUENTO, PALABRA_EN } from '../../supabase/functions/_shared/contenido/esquemas.ts'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const ISABELLA = '0sGQQaD2G2X1s87kHM5b'
const API = 'https://api.elevenlabs.io/v1'
const clave = process.env.ELEVENLABS_API_KEY
if (!clave) throw new Error('Falta ELEVENLABS_API_KEY en .env')

type Alineacion = { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] }

const cuentos = CUENTO.array().parse(JSON.parse(readFileSync(join(RAIZ, 'content', 'cuentos.json'), 'utf8')))
const rutaTiempos = join(RAIZ, 'src', 'voz', 'cuentos-tiempos.json')
const tiempos: Record<string, { archivo: string; palabras: [number, number][] }> = existsSync(rutaTiempos)
  ? JSON.parse(readFileSync(rutaTiempos, 'utf8'))
  : {}

const pendientes = cuentos.filter((c) => !tiempos[c.id] || !existsSync(join(RAIZ, 'public', tiempos[c.id].archivo)))
const caracteres = pendientes.reduce((n, c) => n + c.oraciones.map((o) => o.en).join(' ').length, 0)
console.log(`Pendientes: ${pendientes.length} cuentos, ${caracteres} caracteres`)

for (const c of pendientes) {
  const texto = c.oraciones.map((o) => o.en).join(' ')
  const r = await fetch(`${API}/text-to-speech/${ISABELLA}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': clave, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: texto,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  })
  if (!r.ok) throw new Error(`${r.status}: ${(await r.text()).slice(0, 300)}`)
  const { audio_base64, alignment } = (await r.json()) as { audio_base64: string; alignment: Alineacion }
  if (alignment.characters.join('') !== texto) throw new Error(`${c.id}: la alineación no coincide con el texto`)

  const palabras = [...texto.matchAll(PALABRA_EN)].map((m): [number, number] => {
    const fin = m.index + m[0].length - 1
    return [+alignment.character_start_times_seconds[m.index].toFixed(2), +alignment.character_end_times_seconds[fin].toFixed(2)]
  })
  const archivo = `audio/cuentos/${c.id}.mp3`
  mkdirSync(join(RAIZ, 'public', 'audio', 'cuentos'), { recursive: true })
  writeFileSync(join(RAIZ, 'public', archivo), Buffer.from(audio_base64, 'base64'))
  tiempos[c.id] = { archivo, palabras }
  writeFileSync(rutaTiempos, JSON.stringify(tiempos, null, 1) + '\n')
  console.log(`${c.id}: ${palabras.length} palabras, ${palabras.at(-1)?.[1]} s`)
}
