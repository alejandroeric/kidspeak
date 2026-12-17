import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Botón flotante cuando se publicó una versión nueva de la app: recarga la página con ella.
export function BotonActualizar({ onActualizar = () => location.reload() }: { onActualizar?: () => void }) {
  return (
    <div
      role="status"
      className="marco-dorado fixed right-3 bottom-3 z-50 flex items-center gap-2 rounded-2xl py-1.5 pr-1.5 pl-3"
    >
      <p className="font-titulo text-sm whitespace-nowrap">Hay una versión nueva</p>
      <Button size="sm" onClick={onActualizar}>
        <RefreshCw aria-hidden />
        Actualizar
      </Button>
    </div>
  )
}
