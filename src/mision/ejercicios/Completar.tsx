import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import type { EjercicioDeUnidad as Ejercicio } from '@/contenido'
import { cn } from '@/lib/utils'
import { corregirCompletar, normalizar, ordenEstable } from '../mision'

type Props = {
  ejercicio: Extract<Ejercicio, { tipo: 'completar' }>
  resuelto: boolean
  /** `respuesta`: lo que eligió o escribió, para que Katy sepa qué tipo de error fue. */
  onIntento: (correcto: boolean, respuesta?: string) => void
}

// Oración con un hueco: se toca una opción o se escribe la palabra.
export function Completar({ ejercicio, resuelto, onIntento }: Props) {
  const [probadas, setProbadas] = useState<string[]>([])
  const [escrita, setEscrita] = useState('')
  const [antes, despues] = ejercicio.oracion.split('___')
  const opciones = ordenEstable(ejercicio.opciones, ejercicio.id)
  const respuesta = ejercicio.respuestas[0]

  function probar(texto: string) {
    const correcto = corregirCompletar(ejercicio.respuestas, texto)
    if (!correcto) setProbadas((p) => [...p, normalizar(texto)])
    onIntento(correcto, texto)
  }

  function alEscribir(e: FormEvent) {
    e.preventDefault()
    if (escrita.trim()) probar(escrita)
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="font-titulo text-2xl leading-relaxed md:text-3xl" lang="en">
        {antes}
        <span
          className={cn(
            'mx-1 inline-block min-w-20 rounded-md border-b-4 px-2 text-center',
            resuelto ? 'border-turquesa bg-turquesa-claro' : 'border-dashed border-tinta-suave',
          )}
        >
          {resuelto ? respuesta : <span className="sr-only">espacio en blanco</span>}
        </span>
        {despues}
      </p>

      {!resuelto && (
        <>
          <div role="group" aria-label="Opciones" className="flex flex-wrap gap-3">
            {opciones.map((opcion) => {
              const yaProbada = probadas.includes(normalizar(opcion))
              return (
                <Button
                  key={opcion}
                  variant="outline"
                  size="lg"
                  lang="en"
                  disabled={yaProbada}
                  aria-label={yaProbada ? `${opcion}, ya la probaste` : opcion}
                  onClick={() => probar(opcion)}
                  className={cn('min-w-24', yaProbada && 'border-dashed shadow-none')}
                >
                  {opcion}
                </Button>
              )
            })}
          </div>
          <form onSubmit={alEscribir} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm text-tinta-suave">
              O escribila
              <input
                value={escrita}
                onChange={(e) => setEscrita(e.target.value)}
                lang="en"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="h-12 w-40 rounded-lg border-2 border-tinta bg-superficie px-3 font-titulo text-lg text-tinta focus-visible:ring-4 focus-visible:ring-amarillo focus-visible:outline-none"
              />
            </label>
            <Button type="submit" variant="secondary" size="sm" disabled={!escrita.trim()}>
              Comprobar
            </Button>
          </form>
        </>
      )}
    </div>
  )
}
