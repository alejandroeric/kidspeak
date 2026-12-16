import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { EjercicioDeUnidad as Ejercicio } from '@/contenido'
import { cn } from '@/lib/utils'
import { useBanco } from '../contextoBanco'
import { normalizar, opcionesDeCorreccion } from '../mision'
import { OEscribila } from './OEscribila'

type Props = {
  ejercicio: Extract<Ejercicio, { tipo: 'encontrar-error' }>
  resuelto: boolean
  /** `respuesta`: lo que eligió o escribió, para que Katy sepa qué tipo de error fue. */
  onIntento: (correcto: boolean, respuesta?: string) => void
}

// Dos pasos: tocar la palabra que está mal y después elegir (o escribir) cómo va.
export function EncontrarError({ ejercicio, resuelto, onIntento }: Props) {
  const banco = useBanco()
  const [encontrada, setEncontrada] = useState(false)
  const [probadas, setProbadas] = useState<number[]>([])
  const [correccionesProbadas, setCorreccionesProbadas] = useState<string[]>([])

  function tocarPalabra(i: number) {
    if (i === ejercicio.indiceError) {
      setEncontrada(true)
      return
    }
    setProbadas((p) => [...p, i])
    onIntento(false)
  }

  function corregir(opcion: string) {
    const correcto = normalizar(opcion) === normalizar(ejercicio.correccion)
    if (!correcto) setCorreccionesProbadas((p) => [...p, normalizar(opcion)])
    onIntento(correcto, opcion)
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-lg">{resuelto ? 'Así queda bien.' : encontrada ? '¡Esa es! ¿Cómo va bien?' : 'Tocá la palabra que está mal.'}</p>
      <div role="group" aria-label="Palabras de la oración" className="flex flex-wrap items-end gap-2" lang="en">
        {ejercicio.palabras.map((palabra, i) => {
          const esError = i === ejercicio.indiceError
          const marcada = esError && (encontrada || resuelto)
          const yaProbada = probadas.includes(i)
          return (
            <button
              key={i}
              type="button"
              disabled={encontrada || resuelto || yaProbada}
              onClick={() => tocarPalabra(i)}
              aria-label={yaProbada ? `${palabra}, esta está bien` : palabra}
              className={cn(
                'min-h-12 rounded-lg border-2 px-3 font-titulo text-2xl text-tinta md:text-3xl',
                marcada && resuelto && 'border-turquesa bg-turquesa-claro',
                marcada && !resuelto && 'border-amarillo-borde bg-amarillo-claro',
                !marcada &&
                  !yaProbada &&
                  !encontrada &&
                  !resuelto &&
                  'border-tinta bg-superficie shadow-sticker active:translate-y-[3px] active:shadow-sticker-hundido',
                !marcada && (yaProbada || encontrada || resuelto) && 'border-transparent',
              )}
            >
              {marcada && resuelto ? ejercicio.correccion : palabra}
            </button>
          )
        })}
        <span aria-hidden="true" className="font-titulo text-3xl">
          {ejercicio.cierre}
        </span>
      </div>

      {encontrada && !resuelto && (
        <>
          <div role="group" aria-label="¿Cómo va bien?" className="flex flex-wrap gap-3">
            {opcionesDeCorreccion(ejercicio, banco.ejercicios).map((opcion) => {
              const yaProbada = correccionesProbadas.includes(normalizar(opcion))
              return (
                <Button
                  key={opcion}
                  variant="outline"
                  size="lg"
                  lang="en"
                  disabled={yaProbada}
                  onClick={() => corregir(opcion)}
                  className={cn('min-w-24', yaProbada && 'border-dashed shadow-none')}
                >
                  {opcion}
                </Button>
              )
            })}
          </div>
          <OEscribila onEscribir={corregir} />
        </>
      )}
    </div>
  )
}
