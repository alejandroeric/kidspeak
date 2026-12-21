import { Check, Snail, Volume2 } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useEffectEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { BotonAudio } from '@/mision/BotonAudio'
import type { Velocidad } from '@/mision/useVoz'
import type { Ronda } from './datosJuegos'

// Escuchá y tocá: suena una palabra del tema y se toca la que dijo. Se puede escuchar las veces que
// quiera, también despacito (Tortuga). Si toca otra, no pasa nada: la escucha de nuevo y sigue.

type Props = {
  rondas: readonly Ronda[]
  decir: (texto: string, velocidad?: Velocidad, alTerminar?: () => void) => void
  onTerminar: (aLaPrimera: number) => void
  /** En el nivel 3 no hay modo Tortuga. */
  conTortuga?: boolean
}

export function Escucha({ rondas, decir, onTerminar, conTortuga = true }: Props) {
  const [n, setN] = useState(0)
  const [aLaPrimera, setALaPrimera] = useState(0)
  const [erradas, setErradas] = useState<string[]>([])
  const [acerto, setAcerto] = useState(false)
  const reducir = useReducedMotion()
  const r = rondas[n]

  // Al empezar cada ronda, la palabra suena sola.
  const sonar = useEffectEvent(() => decir(r.palabra))
  useEffect(() => sonar(), [n])

  function tocar(o: string) {
    if (acerto) return
    if (o === r.palabra) {
      setAcerto(true)
      if (erradas.length === 0) setALaPrimera(aLaPrimera + 1)
    } else if (!erradas.includes(o)) {
      setErradas([...erradas, o])
      decir(r.palabra)
    }
  }

  function siguiente() {
    if (n === rondas.length - 1) return onTerminar(aLaPrimera)
    setN(n + 1)
    setErradas([])
    setAcerto(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">
        Palabra {n + 1} de {rondas.length}
      </p>
      <div className="flex items-center gap-3">
        <BotonAudio size="icon" aria-label="Escuchar la palabra" onEscuchar={(fin) => decir(r.palabra, undefined, fin)}>
          <Volume2 aria-hidden="true" />
        </BotonAudio>
        {conTortuga && (
          <BotonAudio
            size="icon-sm"
            aria-label="Escuchar la palabra en modo Tortuga"
            title="Modo Tortuga"
            onEscuchar={(fin) => decir(r.palabra, 'lenta', fin)}
          >
            <Snail aria-hidden="true" />
          </BotonAudio>
        )}
        <p className="text-lg">¿Qué palabra dijo?</p>
      </div>
      <ul aria-label="Palabras" className="grid grid-cols-2 gap-3">
        {r.opciones.map((o) => {
          const errada = erradas.includes(o)
          const correcta = acerto && o === r.palabra
          return (
            <li key={`${n}-${o}`}>
              <motion.div animate={errada && !reducir ? { x: [0, -8, 8, -5, 0] } : undefined} transition={{ duration: 0.4 }}>
                <Button
                  variant="outline"
                  size="lg"
                  lang="en"
                  onClick={() => tocar(o)}
                  aria-label={correcta ? `${o}, ¡esa es!` : errada ? `${o}, no es esa` : o}
                  className={
                    correcta ? 'w-full border-verbo-borde bg-verbo text-xl text-tinta' : errada ? 'w-full text-xl opacity-55' : 'w-full text-xl'
                  }
                >
                  {correcta && <Check aria-hidden="true" />}
                  {o}
                </Button>
              </motion.div>
            </li>
          )
        })}
      </ul>
      <p role="status" className="min-h-7 text-lg">
        {acerto ? '¡Esa es!' : erradas.length > 0 ? 'Esa no. Escuchala otra vez.' : ''}
      </p>
      {acerto && (
        <Button className="self-start" onClick={siguiente}>
          {n === rondas.length - 1 ? 'Terminar' : 'Siguiente palabra'}
        </Button>
      )}
    </div>
  )
}
