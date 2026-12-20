import { Wallet } from 'lucide-react'
import { Hoja } from '@/components/ui/hoja'

// Modo adulto: la IA no contesta porque la cuenta de Anthropic se quedó sin saldo o llegó a su límite de gasto.
export function AvisoSinSaldo({ desde }: { desde: string }) {
  const fecha = new Date(desde).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
  return (
    <Hoja id="h-saldo" titulo="La IA se quedó sin saldo" dibujo={<Wallet aria-hidden className="size-8 text-bosque" />}>
      <p>
        El {fecha} no se pudo leer una tarea: la cuenta de Anthropic no tiene crédito o llegó a su límite de gasto. Cargá saldo o revisá el límite en{' '}
        <a href="https://platform.claude.com/settings/billing" target="_blank" rel="noreferrer" className="font-titulo text-bosque underline">
          la consola de Anthropic
        </a>
        .
      </p>
      <p className="mt-2 text-sm text-tinta-suave">
        Lo que ya está armado funciona igual, y ese intento no contó para el día. Este aviso se va solo cuando la IA vuelva a armar una tarea.
      </p>
    </Hoja>
  )
}
