import { Check } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { Katy } from '../katy/Katy'
import { posiciones, rutaSuave } from './geometria'
import { TEXTO_ESTADO, type Estacion } from './tipos'

// Mapa de una Misión en el claro mágico: los pines ilustrados sobre un sendero de puntitos, y el
// tramo ya recorrido como una cinta de luz. En celular el camino se desliza de costado y arranca
// mostrando la estación actual.

type Props = {
  estaciones: Estacion[]
  onElegir?: (id: string) => void
  /** Título accesible del mapa, por ejemplo el tema de la Misión. */
  titulo: string
}

function imagenDePin(pin: Estacion['pin']): string {
  return `${import.meta.env.BASE_URL}img/pines/${pin}.webp`
}

export function MapaCamino({ estaciones, onElegir, titulo }: Props) {
  const { horizontal } = posiciones(estaciones.length)
  const indiceActual = estaciones.findIndex((e) => e.estado === 'actual')
  const hastaDonde = indiceActual === -1 ? (estaciones.every((e) => e.estado === 'hecha') ? estaciones.length - 1 : 0) : indiceActual
  const desliza = useRef<HTMLDivElement>(null)

  // Celular: centrar la estación actual en la franja que se desliza.
  useEffect(() => {
    const caja = desliza.current
    const actual = caja?.querySelector<HTMLElement>('[data-actual="true"]')
    if (caja && actual) caja.scrollLeft = actual.offsetLeft - caja.clientWidth / 2
  }, [indiceActual])

  return (
    <nav aria-label={titulo} className="w-full">
      <div ref={desliza} className="-mx-4 overflow-x-auto px-4 pt-10 pb-2 md:mx-0 md:overflow-visible md:px-0 md:pt-6">
        <div className="relative h-64 min-w-[44rem] md:h-72 md:min-w-0">
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {/* El sendero entero, apenas marcado */}
            <path
              d={rutaSuave(horizontal, 'x')}
              fill="none"
              vectorEffect="non-scaling-stroke"
              stroke="rgb(255 227 154 / 0.45)"
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray="1 14"
            />
            {/* Lo recorrido: la cinta de luz */}
            {hastaDonde > 0 && (
              <path
                d={rutaSuave(horizontal.slice(0, hastaDonde + 1), 'x')}
                fill="none"
                vectorEffect="non-scaling-stroke"
                stroke="#fff3c4"
                strokeWidth={7}
                strokeLinecap="round"
                strokeDasharray="16 12"
                style={{ filter: 'drop-shadow(0 0 6px #ffd35a)', animation: 'cinta-de-luz 1.4s linear infinite' }}
              />
            )}
          </svg>

          <ol className="contents">
            {estaciones.map((estacion, i) => {
              const bloqueada = estacion.estado === 'bloqueada'
              const actual = estacion.estado === 'actual'
              const hecha = estacion.estado === 'hecha'
              return (
                <li
                  key={estacion.id}
                  data-actual={actual || undefined}
                  style={{ '--x': `${horizontal[i].x}%`, '--y': `${horizontal[i].y}%` } as CSSProperties}
                  className="absolute top-(--y) left-(--x) flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                >
                  <div className="relative">
                    <button
                      type="button"
                      disabled={bloqueada}
                      aria-current={actual ? 'step' : undefined}
                      aria-label={`Estación ${i + 1}: ${estacion.titulo}, ${TEXTO_ESTADO[estacion.estado]}`}
                      onClick={() => onElegir?.(estacion.id)}
                      className={cn(
                        'block rounded-3xl transition-transform duration-150 motion-reduce:transition-none',
                        !bloqueada && 'hover:-translate-y-1 active:translate-y-0.5',
                        actual && '[animation:flota_3s_ease-in-out_infinite]',
                      )}
                    >
                      <img
                        src={imagenDePin(estacion.pin)}
                        alt=""
                        draggable={false}
                        className={cn(
                          'pointer-events-none',
                          actual ? 'size-28 md:size-32' : 'size-24 md:size-28',
                          bloqueada && 'opacity-80',
                        )}
                        style={{
                          filter: bloqueada
                            ? 'grayscale(1) brightness(0.85)'
                            : actual
                              ? 'drop-shadow(0 0 14px rgb(255 211 90 / 0.75))'
                              : 'drop-shadow(0 6px 8px rgb(0 0 0 / 0.35))',
                        }}
                      />
                    </button>
                    {hecha && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-1 -right-1 grid size-9 place-items-center rounded-full border-[3px] border-crema bg-[#2e8540] text-white shadow-md"
                      >
                        <Check className="size-5" strokeWidth={3.5} />
                      </span>
                    )}
                    {actual && (
                      <Katy
                        emocion="contenta"
                        tamano={60}
                        decorativa
                        className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2"
                      />
                    )}
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      // Fondo oscuro: el sendero pasa por debajo del nombre, no lo tacha.
                      'max-w-36 rounded-full border border-oro-luz/40 bg-noche/85 px-2.5 py-0.5 text-center font-titulo text-sm leading-tight whitespace-nowrap',
                      bloqueada ? 'text-[#cfe3d8]' : 'text-crema',
                      actual && 'border-oro-luz font-semibold text-oro-luz',
                    )}
                  >
                    {estacion.titulo}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </nav>
  )
}
