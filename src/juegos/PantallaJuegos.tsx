import { ArrowLeft, Ear, Home, Layers, Target } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import type { Mision } from '@/mision/mision'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { useLogros } from '@/stickers/contextoLogros'
import { clipsDeFestejo } from '@/voz/catalogo'
import { Atrapa } from './Atrapa'
import { JUEGOS, oracionesParaAtrapar, parejasDeMemoria, puedeJugar, rondasParaEscuchar, type IdJuego } from './datosJuegos'
import { Escucha } from './Escucha'
import type { Completar, Pareja, Ronda } from './datosJuegos'
import { Memoria } from './Memoria'

// "Jugar en inglés": elige un tema que ya practicó, después el juego. Los juegos son libres: no hay
// "perdiste" ni van al cuaderno; jugar cuenta como día practicado.

export type TemaParaJugar = { clave: string; titulo: string; nombreEs?: string; mision: Mision }

type Props = {
  temas: readonly TemaParaJugar[]
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo' | 'idiomaKaty'>
  onSalir: () => void
}

const ICONO: Record<IdJuego, typeof Layers> = { memoria: Layers, atrapa: Target, escucha: Ear }

type Fin = { juego: IdJuego; texto: string }

/** Las palabras de una partida: se sortean una sola vez al empezarla, y "Jugar otra vez" trae otras. */
type Datos = { juego: 'memoria'; parejas: Pareja[] } | { juego: 'atrapa'; oraciones: Completar[] } | { juego: 'escucha'; rondas: Ronda[] }

function sortear(mision: Mision, juego: IdJuego): Datos {
  if (juego === 'memoria') return { juego, parejas: parejasDeMemoria(mision) }
  if (juego === 'atrapa') return { juego, oraciones: oracionesParaAtrapar(mision) }
  return { juego, rondas: rondasParaEscuchar(mision) }
}

export function PantallaJuegos({ temas, preferencias, onSalir }: Props) {
  const [tema, setTema] = useState<TemaParaJugar | null>(temas.length === 1 ? temas[0] : null)
  const [juego, setJuego] = useState<IdJuego | null>(null)
  const [partida, setPartida] = useState(0)
  const [datos, setDatos] = useState<Datos | null>(null)
  const [fin, setFin] = useState<Fin | null>(null)
  const { decir, reproducir } = useVoz(preferencias)
  const logros = useLogros()

  const festejar = useEffectEvent(() => reproducir(clipsDeFestejo(preferencias.idiomaKaty), { auto: true }))
  useEffect(() => {
    if (fin) festejar()
  }, [fin])

  /** Fin de una partida: suma el día y, si corresponde, los stickers (el primer juego y las partidas perfectas). */
  function terminar(j: IdJuego, texto: string, perfecta: boolean) {
    logros.practicar()
    logros.lograr('primer-juego')
    if (perfecta) logros.lograr(j === 'memoria' ? 'memoria-perfecta' : j === 'atrapa' ? 'atrapa-perfecto' : 'escucha-perfecto')
    setFin({ juego: j, texto })
  }

  function jugar(j: IdJuego) {
    if (!tema) return
    setDatos(sortear(tema.mision, j))
    setJuego(j)
    setFin(null)
    setPartida(partida + 1)
  }

  function volver() {
    if (juego) {
      setJuego(null)
      setFin(null)
    } else if (tema && temas.length > 1) setTema(null)
    else onSalir()
  }

  const titulo = juego ? JUEGOS.find((j) => j.id === juego)!.titulo : 'Jugar en inglés'

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={volver}>
          <ArrowLeft aria-hidden="true" />
          Volver
        </Button>
        {juego && (
          <Button variant="ghost" size="sm" onClick={onSalir}>
            <Home aria-hidden="true" />
            Volver al inicio
          </Button>
        )}
      </header>

      <main className="flex flex-col gap-5 py-4">
        <div className="flex items-center gap-3">
          <Katy emocion={fin ? 'celebrando' : 'contenta'} tamano={80} />
          <div>
            <h1 className="text-3xl md:text-4xl">{titulo}</h1>
            {tema && (
              <p className="text-lg">
                Tema: <span lang="en">{tema.titulo}</span>
                {tema.nombreEs && <span className="text-tinta-suave"> ({tema.nombreEs})</span>}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-[1.75rem] marco-dorado p-4 md:p-6">
          {!tema ? (
            <section aria-labelledby="elegi-tema">
              <h2 id="elegi-tema" className="mb-4 text-2xl">
                ¿Con qué tema jugamos?
              </h2>
              <ul className="flex flex-col gap-3">
                {temas.map((t) => (
                  <li key={t.clave}>
                    <Button
                      variant="outline"
                      className="h-auto min-h-14 w-full justify-start py-3 text-left whitespace-normal"
                      onClick={() => setTema(t)}
                    >
                      <span lang="en">{t.titulo}</span>
                      {t.nombreEs && <span className="font-normal text-tinta-suave">({t.nombreEs})</span>}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : !juego ? (
            <section aria-labelledby="elegi-juego">
              <h2 id="elegi-juego" className="mb-4 text-2xl">
                Elegí un juego
              </h2>
              <ul className="grid gap-3 sm:grid-cols-3">
                {JUEGOS.filter((j) => puedeJugar(tema.mision, j.id)).map((j) => {
                  const Icono = ICONO[j.id]
                  return (
                    <li key={j.id}>
                      <button
                        type="button"
                        onClick={() => jugar(j.id)}
                        className="flex h-full w-full flex-col items-center gap-2 rounded-3xl border-[3px] border-amarillo-borde bg-superficie p-4 text-center text-tinta shadow-md transition-transform hover:-translate-y-0.5 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-oro-luz motion-reduce:transition-none"
                      >
                        <Icono aria-hidden="true" className="size-10 text-turquesa" />
                        <span className="font-titulo text-xl">{j.titulo}</span>
                        <span className="text-base text-tinta-suave">{j.descripcion}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : fin ? (
            <section aria-labelledby="fin-juego" className="flex flex-col items-start gap-4">
              <h2 id="fin-juego" className="text-3xl">
                ¡Muy bien!
              </h2>
              <p className="text-lg">{fin.texto}</p>
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => jugar(fin.juego)}>Jugar otra vez</Button>
                <Button variant="outline" onClick={() => setJuego(null)}>
                  Elegir otro juego
                </Button>
              </div>
            </section>
          ) : datos?.juego === 'memoria' ? (
            <Memoria
              key={partida}
              parejas={datos.parejas}
              decir={decir}
              onTerminar={(vueltas) => terminar('memoria', `Encontraste todas las parejas en ${vueltas} vueltas.`, vueltas === datos.parejas.length)}
            />
          ) : datos?.juego === 'atrapa' ? (
            <Atrapa
              key={partida}
              oraciones={datos.oraciones}
              decir={decir}
              onTerminar={(n) => terminar('atrapa', `Atrapaste ${n} palabras a la primera.`, n === datos.oraciones.length)}
            />
          ) : (
            datos?.juego === 'escucha' && (
              <Escucha
                key={partida}
                rondas={datos.rondas}
                decir={decir}
                onTerminar={(n) => terminar('escucha', `Reconociste ${n} palabras a la primera.`, n === datos.rondas.length)}
              />
            )
          )}
        </div>
      </main>
    </div>
  )
}
