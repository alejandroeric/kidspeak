import { Check, Lock } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { Katy } from '../katy/Katy'
import { posiciones, rutaSuave } from './geometria'
import { TEXTO_ESTADO, type Estacion } from './tipos'

// Mapa de una Misión: un trazo punteado de "birome" que serpentea y las estaciones encima.
// En notebook va de izquierda a derecha; en celular, de arriba hacia abajo.

type Props = {
  estaciones: Estacion[]
  onElegir?: (id: string) => void
  /** Título accesible del mapa, por ejemplo el tema de la Misión. */
  titulo: string
}

export function MapaCamino({ estaciones, onElegir, titulo }: Props) {
  const reducir = useReducedMotion()
  const { horizontal, vertical } = posiciones(estaciones.length)
  const trazo = 'stroke-indigo [stroke-dasharray:2_10] [stroke-linecap:round] [stroke-width:4]'

  return (
    <nav aria-label={titulo} className="w-full">
      <div
        className="relative mx-auto h-(--alto-vertical) w-full max-w-sm md:h-64 md:max-w-none"
        style={{ '--alto-vertical': `${estaciones.length * 8.5}rem` } as CSSProperties}
      >
        {/* Trazo: uno por orientación; el CSS muestra el que corresponde */}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 hidden size-full md:block">
          <path d={rutaSuave(horizontal, 'x')} fill="none" vectorEffect="non-scaling-stroke" className={trazo} />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full md:hidden">
          <path d={rutaSuave(vertical, 'y')} fill="none" vectorEffect="non-scaling-stroke" className={trazo} />
        </svg>

        <ol className="contents">
          {estaciones.map((estacion, i) => {
            const posicion = {
              '--xh': `${horizontal[i].x}%`,
              '--yh': `${horizontal[i].y}%`,
              '--xv': `${vertical[i].x}%`,
              '--yv': `${vertical[i].y}%`,
            } as CSSProperties
            const bloqueada = estacion.estado === 'bloqueada'
            const actual = estacion.estado === 'actual'

            return (
              <li
                key={estacion.id}
                style={posicion}
                className="absolute top-(--yv) left-(--xv) flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 md:top-(--yh) md:left-(--xh)"
              >
                <div className="relative">
                  {actual && !reducir && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-amarillo"
                      animate={{ scale: [1, 1.35], opacity: [0.6, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                    />
                  )}
                  <button
                    type="button"
                    disabled={bloqueada}
                    aria-current={actual ? 'step' : undefined}
                    aria-label={`Estación ${i + 1}: ${estacion.titulo}, ${TEXTO_ESTADO[estacion.estado]}`}
                    onClick={() => onElegir?.(estacion.id)}
                    className={cn(
                      'relative grid place-items-center rounded-full border-[3px] font-titulo text-xl font-semibold transition-transform duration-100 motion-reduce:transition-none',
                      estacion.estado === 'hecha' &&
                        'size-16 border-tinta bg-turquesa text-white shadow-sticker active:translate-y-[3px] active:shadow-sticker-hundido',
                      actual &&
                        'size-20 border-tinta bg-amarillo text-tinta shadow-sticker active:translate-y-[3px] active:shadow-sticker-hundido',
                      bloqueada && 'size-16 border-dashed border-bloqueado bg-papel text-bloqueado',
                    )}
                  >
                    {estacion.estado === 'hecha' && <Check aria-hidden="true" className="size-8" strokeWidth={3} />}
                    {actual && <span aria-hidden="true">{i + 1}</span>}
                    {bloqueada && <Lock aria-hidden="true" className="size-6" />}
                  </button>
                  {actual && (
                    <Katy
                      emocion="contenta"
                      tamano={56}
                      decorativa
                      className={cn(
                        // En celular se pone del lado de afuera del camino, para no tapar la estación anterior.
                        'pointer-events-none absolute top-3',
                        vertical[i].x < 50 ? '-left-16' : '-right-16',
                        'md:-top-10 md:right-auto md:-right-12 md:left-auto',
                      )}
                    />
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className={cn(
                    // Fondo del color de la tarjeta: el trazo pasa por debajo del nombre, no lo tacha.
                    'max-w-32 rounded-md bg-superficie px-1.5 py-0.5 text-center font-titulo text-sm leading-tight',
                    bloqueada ? 'text-tinta-suave' : 'text-tinta',
                    actual && 'font-semibold',
                  )}
                >
                  {estacion.titulo}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </nav>
  )
}
