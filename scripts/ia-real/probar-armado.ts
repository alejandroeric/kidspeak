// Prueba MANUAL con la IA real (gasta tokens). Nunca corre en la CI.
// Arma una unidad desde una foto o un texto, en memoria (no toca la base), y muestra qué salió,
// cuánto tardó y qué descartaron los controles.
//
//   node --env-file=.env scripts/ia-real/probar-armado.ts <foto.jpg | tarea.txt> [apodo]
//
// Necesita ANTHROPIC_API_KEY en .env (nunca se imprime). La foto conviene que ya esté achicada
// (lado mayor 1600 px), como la mandaría la app.
import Anthropic from '@anthropic-ai/sdk'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { ProveedorAnthropic, type PedidoIA, type ProveedorIA, type RespuestaIA } from '../../supabase/functions/_shared/ia/proveedor.ts'
import { armarUnidad } from '../../supabase/functions/_shared/unidad/armar.ts'

const [archivo, apodo = 'Pupi'] = process.argv.slice(2)
if (!archivo) throw new Error('Falta el archivo: una foto .jpg o un texto .txt')
if (!process.env.ANTHROPIC_API_KEY) throw new Error('Falta ANTHROPIC_API_KEY en .env')

const real = new ProveedorAnthropic({
  cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }),
  modeloInteligente: process.env.AI_MODEL_SMART,
  modeloRapido: process.env.AI_MODEL_FAST,
})

// Envuelve al proveedor para contar tokens y tiempo de cada pedido.
const registro: { tipo: string; segundos: number; entrada: number; salida: number }[] = []
const ia: ProveedorIA = {
  async generar(pedido: PedidoIA): Promise<RespuestaIA> {
    const inicio = Date.now()
    const r = await real.generar(pedido)
    registro.push({ tipo: pedido.tipo, segundos: (Date.now() - inicio) / 1000, entrada: r.tokensEntrada, salida: r.tokensSalida })
    return r
  },
}

const esTexto = archivo.toLowerCase().endsWith('.txt')
const resultado = await armarUnidad(
  { imagenesBase64: esTexto ? [] : [readFileSync(archivo).toString('base64')], texto: esTexto ? readFileSync(archivo, 'utf8') : '', apodo },
  {
    ia,
    cache: { leer: async () => null, guardar: async () => {} },
    sumarLlamada: async () => true,
    hash: async (t) => createHash('sha256').update(t).digest('hex'),
  },
)

console.table(registro)
console.log(JSON.stringify(resultado, null, 2))
