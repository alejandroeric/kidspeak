import { Check, Cloud, CloudOff, Info, LoaderCircle, Settings } from 'lucide-react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { TEMAS, type IdTema } from '@/contenido'
import { ordenDeEstudio } from '@/contenido/grafo'
import { temaPorId } from '@/mision/mision'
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
  temasHechos: readonly IdTema[]
  onElegirTema: (tema: IdTema) => void
}

// Pantalla de inicio de la alumna: Katy saluda y se elige el tema de la Misión.
// (Subir la foto de la tarea para que la app detecte el tema llega en la Etapa 4b.)
export function Inicio({ perfil, estadoNube, onModoAdulto, temasHechos, onElegirTema }: Props) {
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

      <main className="flex flex-1 flex-col gap-8 py-8">
        <div className="flex items-center gap-4">
          <Katy emocion="contenta" tamano={120} />
          <div>
            <h1 className="text-4xl md:text-5xl">¡Hola, {perfil.apodo}!</h1>
            <p className="mt-1 text-lg">¿Qué tema tiene tu tarea? Elegilo y practicamos juntas.</p>
          </div>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {ordenDeEstudio(TEMAS).map((id) => {
            const tema = temaPorId(id)
            const hecho = temasHechos.includes(id)
            const faltan = tema.prerrequisitos.filter((p) => !temasHechos.includes(p))
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onElegirTema(id)}
                  className="flex h-full w-full flex-col items-start gap-1 rounded-2xl border-[3px] border-tinta bg-superficie p-4 text-left shadow-sticker transition-transform duration-100 hover:bg-amarillo-claro active:translate-y-[3px] active:shadow-sticker-hundido motion-reduce:transition-none"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span lang="en" className="font-titulo text-2xl">
                      {tema.titulo}
                    </span>
                    {hecho && (
                      <span className="flex items-center gap-1 rounded-full bg-turquesa px-2 py-0.5 text-sm text-white">
                        <Check aria-hidden="true" className="size-4" strokeWidth={3} />
                        Hecha
                      </span>
                    )}
                  </span>
                  <span className="text-tinta-suave">{tema.nombreEs}</span>
                  {faltan.length > 0 && (
                    <span className="mt-1 flex items-center gap-1 text-sm">
                      <Info aria-hidden="true" className="size-4" />
                      Conviene antes: <span lang="en">{faltan.map((f) => temaPorId(f).titulo).join(', ')}</span>
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </main>
    </div>
  )
}
