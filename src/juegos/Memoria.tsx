import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import type { Velocidad } from '@/mision/useVoz'
import { cartasDe, type Carta, type Pareja } from './datosJuegos'

// Memoria: las cartas están boca abajo; se dan vuelta de a dos y se juntan la palabra en inglés con
// su traducción. Al dar vuelta una en inglés, suena. Si no son pareja, se vuelven a tapar solas.

type Props = {
  parejas: readonly Pareja[]
  decir: (texto: string, velocidad?: Velocidad) => void
  onTerminar: (vueltas: number) => void
}

export function Memoria({ parejas, decir, onTerminar }: Props) {
  const [cartas] = useState(() => cartasDe(parejas))
  const [abiertas, setAbiertas] = useState<string[]>([])
  const [encontradas, setEncontradas] = useState<string[]>([])
  const [vueltas, setVueltas] = useState(0)
  const [aviso, setAviso] = useState('')

  // Dos cartas abiertas que no son pareja: se tapan después de un ratito, para que alcance a leerlas.
  useEffect(() => {
    if (abiertas.length < 2) return
    const t = setTimeout(() => setAbiertas([]), 1400)
    return () => clearTimeout(t)
  }, [abiertas])

  function tocar(carta: Carta) {
    if (abiertas.length === 2 || abiertas.includes(carta.id) || encontradas.includes(carta.pareja)) return
    if (carta.idioma === 'en') decir(carta.texto)
    if (abiertas.length === 0) {
      setAbiertas([carta.id])
      setAviso('')
      return
    }
    const primera = cartas.find((c) => c.id === abiertas[0])!
    setVueltas(vueltas + 1)
    if (primera.pareja === carta.pareja) {
      const ahora = [...encontradas, carta.pareja]
      setEncontradas(ahora)
      setAbiertas([])
      const par = parejas.find((p) => p.en === carta.pareja)!
      setAviso(`¡Pareja! ${par.en} es "${par.es}".`)
      if (ahora.length === parejas.length) onTerminar(vueltas + 1)
    } else {
      setAbiertas([abiertas[0], carta.id])
      setAviso('No son pareja. Mirá bien dónde están y seguí.')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">
        Encontraste {encontradas.length} de {parejas.length} parejas.
      </p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
        {cartas.map((c, i) => {
          const encontrada = encontradas.includes(c.pareja)
          const visible = encontrada || abiertas.includes(c.id)
          return (
            <li key={c.id}>
              <motion.button
                type="button"
                onClick={() => tocar(c)}
                aria-label={visible ? `${c.texto}${encontrada ? ', pareja encontrada' : ''}` : `Carta ${i + 1}, boca abajo`}
                aria-disabled={encontrada}
                animate={{ rotateY: visible ? 0 : 180 }}
                transition={{ duration: 0.3 }}
                className={cn(
                  'grid h-24 w-full place-items-center rounded-2xl border-[3px] p-2 text-center font-titulo text-lg leading-tight break-words shadow-md sm:h-28 sm:text-xl',
                  'focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-oro-luz',
                  encontrada
                    ? 'border-verbo-borde bg-verbo text-tinta'
                    : visible
                      ? 'border-amarillo-borde bg-superficie text-tinta'
                      : 'border-oro-luz bg-[radial-gradient(circle_at_50%_40%,#1d4d40_0%,#0c2c27_80%)] text-oro-luz',
                )}
              >
                {/* De espaldas se ve el dorso (una estrellita), y el texto al derecho cuando se da vuelta. */}
                <span
                  aria-hidden="true"
                  style={{ transform: visible ? undefined : 'rotateY(180deg)' }}
                  lang={visible && c.idioma === 'en' ? 'en' : undefined}
                >
                  {visible ? c.texto : '★'}
                </span>
              </motion.button>
            </li>
          )
        })}
      </ul>
      <p role="status" className="min-h-7 text-lg">
        {aviso}
      </p>
    </div>
  )
}
