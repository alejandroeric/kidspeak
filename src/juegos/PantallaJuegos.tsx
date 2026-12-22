import { ArrowLeft, Ear, Home, Layers, Shuffle, Target } from 'lucide-react'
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
import type { Fuente, OracionAtrapa, Pareja, Ronda } from './datosJuegos'
import { Memoria } from './Memoria'
import { anotarPartida, anotarVistas, leerNivel, leerVistas, NIVEL_MAXIMO, type Nivel } from './nivelJuegos'

// "Jugar en inglés": elige un tema (los de sus tareas, los fijos o "Mezcla de todo"), después el juego. Los juegos son libres: no hay
// "perdiste" ni van al cuaderno; jugar cuenta como día practicado. Cada juego tiene 3 niveles por tema:
// si termina la partida bien, la próxima es más difícil.

/** `deTarea`: salió de una tarea cargada. `misiones`: todo lo que hay de ese tema (puede tener más de una tarea). */
export type TemaParaJugar = { clave: string; titulo: string; nombreEs?: string; misiones: readonly Mision[]; deTarea?: boolean }

const MEZCLA = 'mezcla'

type Props = {
  perfilId: string
  temas: readonly TemaParaJugar[]
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo' | 'idiomaKaty'>
  onSalir: () => void
}

const ICONO: Record<IdJuego, typeof Layers> = { memoria: Layers, atrapa: Target, escucha: Ear }

type Fin = { juego: IdJuego; texto: string; subio?: Nivel }

/** Las palabras de una partida: se eligen una sola vez al empezarla, y "Jugar otra vez" trae otras. */
type Datos = ({ juego: 'memoria'; parejas: Pareja[] } | { juego: 'atrapa'; oraciones: OracionAtrapa[] } | { juego: 'escucha'; rondas: Ronda[] }) & {
  nivel: Nivel
}

function sortear(fuente: Fuente, juego: IdJuego, nivel: Nivel): Datos {
  if (juego === 'memoria') return { juego, nivel, parejas: parejasDeMemoria(fuente, nivel) }
  if (juego === 'atrapa') return { juego, nivel, oraciones: oracionesParaAtrapar(fuente, nivel) }
  return { juego, nivel, rondas: rondasParaEscuchar(fuente, nivel) }
}

/** Lo que salió en una partida, para no repetirlo en la próxima. */
const loQueSalio = (d: Datos): string[] =>
  d.juego === 'memoria' ? d.parejas.map((p) => p.en) : d.juego === 'atrapa' ? d.oraciones.map((o) => o.oracion) : d.rondas.map((r) => r.palabra)

function ListaTemas({ titulo, temas, onElegir }: { titulo: string; temas: readonly TemaParaJugar[]; onElegir: (t: TemaParaJugar) => void }) {
  if (temas.length === 0) return null
  return (
    <>
      <h3 className="mt-5 mb-2 text-xl">{titulo}</h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {temas.map((t) => (
          <li key={t.clave}>
            <Button
              variant="outline"
              className="h-auto min-h-14 w-full flex-wrap justify-start gap-x-2 gap-y-0 py-3 text-left whitespace-normal"
              onClick={() => onElegir(t)}
            >
              <span lang="en">{t.titulo}</span>
              {t.nombreEs && <span className="font-normal text-tinta-suave">({t.nombreEs})</span>}
            </Button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function PantallaJuegos({ perfilId, temas, preferencias, onSalir }: Props) {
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

  /**
   * Fin de una partida: suma el día, los stickers que correspondan (el primer juego y las partidas
   * perfectas) y anota cómo le fue, que decide el nivel de la próxima.
   */
  function terminar(j: IdJuego, texto: string, errores: number) {
    logros.practicar()
    logros.lograr('primer-juego')
    if (errores === 0) logros.lograr(j === 'memoria' ? 'memoria-perfecta' : j === 'atrapa' ? 'atrapa-perfecto' : 'escucha-perfecto')
    const antes = datos?.nivel ?? 1
    const despues = tema ? anotarPartida(perfilId, tema.clave, j, errores) : antes
    setFin({ juego: j, texto, subio: despues > antes ? despues : undefined })
  }

  function jugar(j: IdJuego) {
    if (!tema) return
    const apoyo = tema.clave === MEZCLA ? [] : temas.filter((t) => t.clave !== tema.clave).flatMap((t) => t.misiones)
    const nuevos = sortear({ misiones: tema.misiones, apoyo, vistas: leerVistas(perfilId, tema.clave, j) }, j, leerNivel(perfilId, tema.clave, j))
    anotarVistas(perfilId, tema.clave, j, loQueSalio(nuevos))
    setDatos(nuevos)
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

  const titulo = juego ? `${JUEGOS.find((j) => j.id === juego)!.titulo}${datos && !fin ? ` · Nivel ${datos.nivel}` : ''}` : 'Jugar en inglés'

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
                Tema: <span lang={tema.clave === MEZCLA ? undefined : 'en'}>{tema.titulo}</span>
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
              <Button
                className="h-auto min-h-14 w-full py-3 whitespace-normal"
                onClick={() => setTema({ clave: MEZCLA, titulo: 'Mezcla de todo', misiones: temas.flatMap((t) => t.misiones) })}
              >
                <Shuffle aria-hidden="true" />
                Mezcla de todo
              </Button>
              <ListaTemas titulo="De tus tareas" temas={temas.filter((t) => t.deTarea)} onElegir={setTema} />
              <ListaTemas titulo="Más temas" temas={temas.filter((t) => !t.deTarea)} onElegir={setTema} />
            </section>
          ) : !juego ? (
            <section aria-labelledby="elegi-juego">
              <h2 id="elegi-juego" className="mb-4 text-2xl">
                Elegí un juego
              </h2>
              <ul className="grid gap-3 sm:grid-cols-3">
                {JUEGOS.filter((j) => puedeJugar(tema.misiones, j.id)).map((j) => {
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
                        <span className="rounded-full bg-amarillo-claro px-3 text-base text-tinta">
                          Nivel {leerNivel(perfilId, tema.clave, j.id)} de {NIVEL_MAXIMO}
                        </span>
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
              {fin.subio && (
                <p role="status" className="rounded-2xl bg-amarillo-claro p-3 font-titulo text-2xl text-tinta">
                  ¡Subiste al nivel {fin.subio}!{' '}
                  <span className="font-sans text-lg">
                    {fin.subio === NIVEL_MAXIMO
                      ? 'Es el más difícil: palabras más largas y más parecidas.'
                      : 'La próxima partida es un poco más difícil.'}
                  </span>
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => jugar(fin.juego)}>{fin.subio ? `Jugar el nivel ${fin.subio}` : 'Jugar otra vez'}</Button>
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
              onTerminar={(vueltas) => terminar('memoria', `Encontraste todas las parejas en ${vueltas} vueltas.`, vueltas - datos.parejas.length)}
            />
          ) : datos?.juego === 'atrapa' ? (
            <Atrapa
              key={partida}
              oraciones={datos.oraciones}
              decir={decir}
              onTerminar={(n) => terminar('atrapa', `Atrapaste ${n} palabras a la primera.`, datos.oraciones.length - n)}
            />
          ) : (
            datos?.juego === 'escucha' && (
              <Escucha
                key={partida}
                rondas={datos.rondas}
                decir={decir}
                conTortuga={datos.nivel < NIVEL_MAXIMO}
                onTerminar={(n) => terminar('escucha', `Reconociste ${n} palabras a la primera.`, datos.rondas.length - n)}
              />
            )
          )}
        </div>
      </main>
    </div>
  )
}
