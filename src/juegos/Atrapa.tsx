import { Lightbulb } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { mezclar } from './datosJuegos'
import type { OracionAtrapa } from './datosJuegos'
import type { Velocidad } from '@/mision/useVoz'

// Atrapá la palabra: arriba la oración con el hueco; abajo las palabras flotan despacito y se toca
// la que completa. No se pierde nunca: si toca una que no va, Katy le da la pista y sigue intentando.
// Las oraciones del cuento (nivel 3) no traen pista: muestran qué dice la oración en castellano.

type Props = {
  oraciones: readonly OracionAtrapa[]
  decir: (texto: string, velocidad?: Velocidad) => void
  onTerminar: (aLaPrimera: number) => void
}

export function Atrapa({ oraciones, decir, onTerminar }: Props) {
  const [n, setN] = useState(0)
  const [aLaPrimera, setALaPrimera] = useState(0)
  const [erradas, setErradas] = useState<string[]>([])
  const [lista, setLista] = useState(false)
  const reducir = useReducedMotion()
  const e = oraciones[n]
  const [opciones, setOpciones] = useState(() => mezclar(oraciones[0].opciones))
  const [antes, despues] = e.oracion.split('___')
  const completa = e.oracion.replace('___', e.respuestas[0])

  function tocar(palabra: string) {
    if (lista) return
    if (e.respuestas.includes(palabra)) {
      setLista(true)
      if (erradas.length === 0) setALaPrimera(aLaPrimera + 1)
      decir(completa)
    } else if (!erradas.includes(palabra)) setErradas([...erradas, palabra])
  }

  function siguiente() {
    if (n === oraciones.length - 1) return onTerminar(aLaPrimera)
    setN(n + 1)
    setOpciones(mezclar(oraciones[n + 1].opciones))
    setErradas([])
    setLista(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">
        Oración {n + 1} de {oraciones.length}
      </p>
      <p lang="en" className="rounded-2xl bg-superficie p-4 font-titulo text-2xl leading-relaxed text-tinta md:text-3xl">
        {antes}
        <span
          className={
            lista ? 'rounded-lg bg-verbo px-2 ring-2 ring-verbo-borde' : 'inline-block min-w-20 border-b-4 border-dashed border-amarillo-borde'
          }
        >
          {lista ? e.respuestas[0] : <span className="sr-only">hueco</span>}
        </span>
        {despues}
      </p>
      {!e.pista && !lista && <p className="text-lg text-tinta-suave">Dice: {e.traduccion}</p>}

      {lista ? (
        <div className="flex flex-col gap-3">
          <p role="status" className="text-lg">
            ¡Atrapada! <span className="text-tinta-suave">{e.traduccion}</span>
          </p>
          <Button className="self-start" onClick={siguiente}>
            {n === oraciones.length - 1 ? 'Terminar' : 'Siguiente oración'}
          </Button>
        </div>
      ) : (
        <>
          <p id="atrapa-consigna" className="text-lg">
            Tocá la palabra que va en el hueco:
          </p>
          <ul aria-labelledby="atrapa-consigna" className="flex min-h-40 flex-wrap items-center justify-center gap-4 py-2">
            {opciones.map((o, i) => {
              const errada = erradas.includes(o)
              return (
                <motion.li
                  key={`${n}-${o}`}
                  // Flotan despacito, cada una a su ritmo; con movimiento reducido se quedan quietas.
                  animate={reducir ? undefined : { y: [0, -14, 0, 10, 0] }}
                  transition={{ duration: 4 + i * 0.7, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <motion.div animate={errada && !reducir ? { x: [0, -8, 8, -5, 0] } : undefined} transition={{ duration: 0.4 }}>
                    <Button
                      variant="outline"
                      lang="en"
                      size="lg"
                      onClick={() => tocar(o)}
                      aria-label={errada ? `${o}, no va` : o}
                      className={errada ? 'rounded-full text-xl opacity-55' : 'rounded-full text-xl'}
                    >
                      {o}
                    </Button>
                  </motion.div>
                </motion.li>
              )
            })}
          </ul>
          {erradas.length > 0 && (
            <p role="status" className="flex items-start gap-2 rounded-2xl bg-amarillo-claro p-3 text-lg text-tinta">
              <Lightbulb aria-hidden="true" className="mt-1 size-5 shrink-0" />
              <span>{e.pista ? `Esa no va. Pista: ${e.pista}` : 'Esa no va. Fijate qué dice la oración y probá con otra.'}</span>
            </p>
          )}
        </>
      )}
    </div>
  )
}
