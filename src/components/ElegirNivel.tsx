import { Tilde } from '@/components/ui/pildora'
import { clasePildora } from '@/lib/pildora'
import { cn } from '@/lib/utils'
import { NIVELES, NOMBRE_NIVEL, type Nivel } from '@/perfil/perfil'

type Props = {
  /** Nombre del grupo de opciones (único en la pantalla). */
  nombre: string
  /** null: "Como viene la tarea" (solo si se ofrece esa opción). */
  valor: Nivel | null
  onCambiar: (nivel: Nivel | null) => void
  /** Suma la opción "Como viene la tarea" adelante. */
  comoViene?: boolean
}

// Las píldoras para elegir el nivel de los ejercicios: al cargar la tarea y al modificar un tema cargado.
export function ElegirNivel({ nombre, valor, onCambiar, comoViene = false }: Props) {
  const opciones: (Nivel | null)[] = comoViene ? [null, ...NIVELES] : [...NIVELES]
  return (
    <div className="flex flex-wrap gap-1.5 sm:gap-2">
      {opciones.map((n) => {
        const elegido = valor === n
        const [titulo, examen] = n ? NOMBRE_NIVEL[n].split(' (') : ['Como viene la tarea']
        return (
          <label key={n ?? 'como-viene'} className={cn(clasePildora(elegido), 'gap-1 px-3 text-sm sm:gap-2 sm:px-4 sm:text-base')}>
            <input type="radio" name={nombre} className="sr-only" checked={elegido} onChange={() => onCambiar(n)} />
            <Tilde visible={elegido} />
            {titulo}
            {examen && <span className="hidden text-sm font-normal text-tinta-suave sm:inline">{examen.replace(')', '')}</span>}
          </label>
        )
      })}
    </div>
  )
}
