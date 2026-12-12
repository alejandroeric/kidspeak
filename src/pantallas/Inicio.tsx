import { Cloud, CloudOff, LoaderCircle, Settings } from 'lucide-react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import type { Perfil } from '@/perfil/perfil'

export type EstadoNube = 'guardado' | 'sincronizando' | 'sin-conexion'

const TEXTO_NUBE: Record<EstadoNube, string> = {
  guardado: 'Todo guardado en la nube',
  sincronizando: 'Guardando en la nube…',
  'sin-conexion': 'Sin internet: se guarda en esta compu y se sube cuando vuelva',
}

type Props = {
  perfil: Perfil
  estadoNube: EstadoNube
  onModoAdulto: () => void
}

// Pantalla de inicio de la alumna. Por ahora saluda; las Misiones llegan en la Etapa 4.
export function Inicio({ perfil, estadoNube, onModoAdulto }: Props) {
  const Icono = estadoNube === 'guardado' ? Cloud : estadoNube === 'sincronizando' ? LoaderCircle : CloudOff
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 md:px-8">
      <header className="flex items-center justify-between gap-4">
        <p role="status" className="flex items-center gap-2 text-sm text-tinta-suave">
          <Icono aria-hidden="true" className="size-5" />
          {TEXTO_NUBE[estadoNube]}
        </p>
        <Button variant="ghost" size="sm" onClick={onModoAdulto}>
          <Settings aria-hidden="true" />
          Modo adulto
        </Button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
        <Katy emocion="contenta" tamano={180} />
        <h1 className="text-4xl md:text-5xl">¡Hola, {perfil.apodo}!</h1>
        <p className="max-w-[45ch] text-lg">Soy Katy. Muy pronto vas a poder subir tu tarea y vamos a practicar juntas.</p>
      </main>
    </div>
  )
}
