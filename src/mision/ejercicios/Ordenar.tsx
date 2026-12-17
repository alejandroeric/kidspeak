import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Button } from '@/components/ui/button'
import type { EjercicioDeUnidad as Ejercicio } from '@/contenido'
import { cn } from '@/lib/utils'
import { corregirOrdenar, mezclarBloques, unirOracion } from '../mision'
import { ESTILO_FUNCION } from './bloques'

type Props = {
  ejercicio: Extract<Ejercicio, { tipo: 'ordenar' }>
  resuelto: boolean
  /** `respuesta`: lo que eligió o escribió, para que Katy sepa qué tipo de error fue. */
  onIntento: (correcto: boolean, respuesta?: string) => void
}

const TIPO_ARRASTRE = 'application/x-bloque'

// Armar la oración con bloques de color. Tocar un bloque lo sube a la oración y tocarlo
// de nuevo lo baja. Con mouse también se arrastra. Con teclado: Tab y Enter.
export function Ordenar({ ejercicio, resuelto, onIntento }: Props) {
  const mezclados = useMemo(() => mezclarBloques(ejercicio.bloques, ejercicio.id), [ejercicio])
  const [armados, setArmados] = useState<number[]>([])
  // El foco sigue al bloque que se movió: así con teclado no hay que volver a empezar.
  const contenedor = useRef<HTMLDivElement>(null)
  const enfocar = useRef<number | null>(null)
  useEffect(() => {
    if (enfocar.current === null) return
    contenedor.current?.querySelector<HTMLButtonElement>(`[data-bloque="${enfocar.current}"]`)?.focus()
    enfocar.current = null
  }, [armados])
  const sueltos = mezclados.map((_, i) => i).filter((i) => !armados.includes(i))
  const completos = armados.length === mezclados.length

  const subir = (i: number, antesDe?: number) =>
    setArmados((a) => {
      const sin = a.filter((x) => x !== i)
      const pos = antesDe === undefined ? sin.length : Math.max(0, sin.indexOf(antesDe))
      return [...sin.slice(0, pos), i, ...sin.slice(pos)]
    })
  const bajar = (i: number) => setArmados((a) => a.filter((x) => x !== i))

  const alArrastrar = (i: number) => (e: DragEvent) => e.dataTransfer.setData(TIPO_ARRASTRE, String(i))
  const permitir = (e: DragEvent) => {
    if (e.dataTransfer.types.includes(TIPO_ARRASTRE)) e.preventDefault()
  }
  const soltar = (accion: (i: number) => void) => (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const i = Number(e.dataTransfer.getData(TIPO_ARRASTRE))
    if (!Number.isNaN(i)) accion(i)
  }

  function comprobar() {
    onIntento(
      corregirOrdenar(
        ejercicio.bloques.map((b) => b.texto),
        armados.map((i) => mezclados[i].texto),
      ),
    )
  }

  const bloque = (i: number, enOracion: boolean) => {
    const b = mezclados[i]
    const estilo = ESTILO_FUNCION[b.funcion]
    return (
      <motion.li key={i} layout layoutId={`${ejercicio.id}-${i}`} transition={{ duration: 0.2 }}>
        <button
          type="button"
          draggable={!resuelto}
          disabled={resuelto}
          onDragStart={alArrastrar(i)}
          onDragOver={enOracion ? permitir : undefined}
          onDrop={enOracion ? soltar((j) => subir(j, i)) : undefined}
          data-bloque={i}
          onClick={() => {
            enfocar.current = i
            if (enOracion) bajar(i)
            else subir(i)
          }}
          // Empieza con lo que se ve escrito ("is acción"): así también lo encuentra quien maneja la compu con la voz.
          aria-label={`${b.texto} ${estilo.nombre}, ${enOracion ? 'tocá para sacarlo de la oración' : 'tocá para ponerlo en la oración'}`}
          className={cn(
            'flex min-h-14 flex-col items-center justify-center rounded-xl border-[3px] px-4 py-1 text-tinta transition-transform duration-100 motion-reduce:transition-none',
            estilo.clase,
            !resuelto && 'cursor-grab shadow-sticker active:translate-y-[3px] active:shadow-sticker-hundido',
            'disabled:opacity-100',
          )}
        >
          <span lang="en" className="font-titulo text-xl leading-tight md:text-2xl">
            {b.texto}
          </span>{' '}
          <span aria-hidden="true" className="text-xs font-semibold">
            {estilo.nombre}
          </span>
        </button>
      </motion.li>
    )
  }

  return (
    <div ref={contenedor} className="flex flex-col gap-5">
      <div
        onDragOver={permitir}
        onDrop={soltar((i) => subir(i))}
        className={cn(
          'flex min-h-24 flex-wrap items-center gap-2 rounded-2xl border-[3px] p-3',
          resuelto ? 'border-turquesa bg-turquesa-claro' : 'border-dashed border-tinta-suave bg-superficie',
        )}
      >
        <p className="sr-only">Tu oración:</p>
        {armados.length === 0 && <p className="text-tinta-suave">Tocá los bloques en orden para armar la oración.</p>}
        <ol className="contents">{armados.map((i) => bloque(i, true))}</ol>
        {armados.length > 0 && (
          <span aria-hidden="true" className="font-titulo text-3xl">
            {ejercicio.cierre}
          </span>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {armados.length > 0
          ? `Llevás: ${unirOracion(
              armados.map((i) => mezclados[i].texto),
              '',
            )}`
          : ''}
      </p>

      {!resuelto && (
        <>
          <div onDragOver={permitir} onDrop={soltar(bajar)} className="min-h-16 rounded-2xl bg-papel p-2">
            <p className="sr-only">Bloques sueltos:</p>
            <ul className="flex flex-wrap gap-3">{sueltos.map((i) => bloque(i, false))}</ul>
          </div>
          <div>
            <Button onClick={comprobar} disabled={!completos}>
              Comprobar la oración
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
