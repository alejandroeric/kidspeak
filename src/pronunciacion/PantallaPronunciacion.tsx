import { ArrowLeft, Frown, Meh, Mic, Rabbit, RotateCcw, Smile, Snail, Square, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { BotonAudio } from '@/mision/BotonAudio'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { clipExplicacion, clipIngles } from '@/voz/catalogo'
import { PRACTICAS_TRABALENGUAS, practicasDeSonidos, type Practica } from './practicas'
import { useGrabadora } from './useGrabadora'

// "Practicá cómo suena": elige un sonido de sus temas o un trabalenguas, escucha el modelo
// (Tortuga, Normal o Conejo), se graba, se escucha y elige con una carita cómo le salió.
// Sin puntajes ni rojo. La grabación no sale de la compu.

type Props = {
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo'>
  /** Los temas que trabajó (hechos o cargados): de ahí salen los sonidos. */
  temas: readonly string[]
  onSalir: () => void
}

type Velocidad = 'lenta' | 'normal' | 'rapida'

const CARITAS = [
  { valor: 'bien', texto: 'Me salió bien', Icono: Smile },
  { valor: 'mas-o-menos', texto: 'Más o menos', Icono: Meh },
  { valor: 'costo', texto: 'Me costó', Icono: Frown },
] as const

const VELOCIDADES = [
  { valor: 'lenta', texto: 'Tortuga', Icono: Snail },
  { valor: 'normal', texto: 'Normal', Icono: null },
  { valor: 'rapida', texto: 'Conejo', Icono: Rabbit },
] as const

export function PantallaPronunciacion({ preferencias, temas, onSalir }: Props) {
  const [elegida, setElegida] = useState<Practica | null>(null)
  const voz = useVoz(preferencias)
  const sonidos = practicasDeSonidos(temas)

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 md:px-8">
      <header>
        <Button variant="ghost" size="sm" onClick={elegida ? () => setElegida(null) : onSalir}>
          <ArrowLeft aria-hidden="true" />
          {elegida ? 'Elegir otra' : 'Volver'}
        </Button>
      </header>

      <main className="flex flex-col gap-6 py-6">
        <div className="flex items-center gap-4">
          <Katy emocion="contenta" tamano={96} />
          <div>
            <h1 className="text-4xl md:text-5xl">Practicá cómo suena</h1>
            <p className="mt-1 text-lg">{elegida ? 'Escuchá, grabate y fijate cómo te salió.' : 'Elegí qué querés decir en voz alta.'}</p>
          </div>
        </div>

        {elegida ? (
          <Practicar key={elegida.id} practica={elegida} voz={voz} onOtra={() => setElegida(null)} />
        ) : (
          <>
            <section aria-labelledby="sonidos" className="flex flex-col gap-3">
              <h2 id="sonidos" className="text-2xl">
                Sonidos de tus temas
              </h2>
              {sonidos.length > 0 ? (
                <ListaPracticas practicas={sonidos} onElegir={setElegida} />
              ) : (
                <p className="text-lg">Cuando hagas una Misión, acá aparecen los sonidos de ese tema.</p>
              )}
            </section>
            <section aria-labelledby="trabalenguas" className="flex flex-col gap-3">
              <h2 id="trabalenguas" className="text-2xl">
                Trabalenguas
              </h2>
              <ListaPracticas practicas={PRACTICAS_TRABALENGUAS} onElegir={setElegida} />
            </section>
          </>
        )}
      </main>
    </div>
  )
}

function ListaPracticas({ practicas, onElegir }: { practicas: Practica[]; onElegir: (p: Practica) => void }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {practicas.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onElegir(p)}
            className="flex h-full w-full flex-col items-start gap-1 rounded-2xl border-[3px] border-tinta bg-superficie p-4 text-left text-tinta shadow-sticker transition-transform duration-100 hover:bg-amarillo-claro active:translate-y-[3px] active:shadow-sticker-hundido motion-reduce:transition-none"
          >
            <span lang={p.tipo === 'trabalenguas' ? 'en' : undefined} className="font-titulo text-xl">
              {p.titulo}
            </span>
            <span lang={p.tipo === 'sonido' ? 'en' : undefined} className="text-tinta-suave">
              {p.tipo === 'sonido' ? p.frases.join(', ') : p.traduccion}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Practicar({ practica, voz, onOtra }: { practica: Practica; voz: ReturnType<typeof useVoz>; onOtra: () => void }) {
  const [n, setN] = useState(0)
  const [velocidad, setVelocidad] = useState<Velocidad>('normal')
  const [terminada, setTerminada] = useState(false)
  const grabadora = useGrabadora(practica.tipo === 'trabalenguas' ? 8 : 4)
  const frase = practica.frases[n]

  function elegirCarita() {
    grabadora.olvidar()
    if (n + 1 < practica.frases.length) setN(n + 1)
    else setTerminada(true)
  }

  if (terminada)
    return (
      <section
        aria-live="polite"
        className="flex flex-col items-center gap-4 rounded-3xl border-[3px] border-tinta bg-superficie p-6 text-center text-tinta shadow-sticker"
      >
        <Katy emocion="celebrando" tamano={120} />
        <p className="font-titulo text-2xl">¡Lo dijiste todo en voz alta!</p>
        <p className="text-lg">Cuanto más lo decís, más fácil sale.</p>
        <Button size="lg" onClick={onOtra}>
          Practicar otra cosa
        </Button>
      </section>
    )

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Consejo de Katy" className="flex items-start gap-3 rounded-3xl bg-amarillo-claro p-4 text-tinta">
        <Katy emocion="pensando" tamano={56} decorativa className="shrink-0" />
        <div className="flex flex-1 flex-col gap-1">
          <p className="font-titulo text-lg" lang={practica.tipo === 'trabalenguas' ? 'en' : undefined}>
            {practica.tipo === 'sonido' ? practica.titulo : 'Trabalenguas'}
          </p>
          <p className="text-lg">{practica.consejo}</p>
        </div>
        <BotonAudio
          size="icon-sm"
          aria-label="Escuchar el consejo de Katy"
          className="shrink-0"
          onEscuchar={(fin) => voz.reproducir([clipExplicacion(practica.id, practica.consejo)], { alTerminar: fin })}
        >
          <Volume2 aria-hidden="true" />
        </BotonAudio>
      </section>

      <section
        aria-label="Para decir"
        className="flex flex-col gap-5 rounded-3xl border-[3px] border-tinta bg-superficie p-5 text-tinta shadow-sticker"
      >
        {practica.frases.length > 1 && (
          <p className="text-tinta-suave">
            Palabra {n + 1} de {practica.frases.length}
          </p>
        )}
        <div>
          <p lang="en" className="font-titulo text-4xl md:text-5xl">
            {frase}
          </p>
          {practica.traduccion && <p className="mt-1 text-lg text-tinta-suave">{practica.traduccion}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <BotonAudio
            size="lg"
            aria-label={`Escuchar: ${frase}`}
            onEscuchar={(fin) =>
              voz.reproducir([{ ...clipIngles(frase, velocidad === 'lenta'), rapido: velocidad === 'rapida' }], { alTerminar: fin })
            }
          >
            <Volume2 aria-hidden="true" />
            Escuchar
          </BotonAudio>
          <div role="group" aria-label="Velocidad" className="flex flex-wrap gap-2">
            {VELOCIDADES.map(({ valor, texto, Icono }) => (
              <Button
                key={valor}
                size="sm"
                variant={velocidad === valor ? 'medalla' : 'outline'}
                aria-pressed={velocidad === valor}
                onClick={() => setVelocidad(valor)}
              >
                {Icono && <Icono aria-hidden="true" />}
                {texto}
              </Button>
            ))}
          </div>
        </div>

        <Grabar grabadora={grabadora} />

        <div role="group" aria-label="¿Cómo te salió?" className="flex flex-col gap-2">
          <p className="text-lg">¿Cómo te salió?</p>
          <div className="flex flex-wrap gap-3">
            {CARITAS.map(({ valor, texto, Icono }) => (
              <Button key={valor} variant="outline" onClick={elegirCarita}>
                <Icono aria-hidden="true" />
                {texto}
              </Button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

function Grabar({ grabadora }: { grabadora: ReturnType<typeof useGrabadora> }) {
  const { estado, url, grabar, parar } = grabadora

  if (estado === 'sin-microfono')
    return (
      <p role="status" className="rounded-2xl bg-noche/10 p-3 text-lg">
        No puedo usar el micrófono. Decilo en voz alta y después elegí cómo te salió.
      </p>
    )

  return (
    <div className="flex flex-wrap items-center gap-3">
      {estado === 'grabando' ? (
        <Button size="lg" variant="secondary" onClick={parar} className="min-w-40">
          <Square aria-hidden="true" className="fill-current motion-safe:animate-pulse" />
          Parar
        </Button>
      ) : (
        <Button size="lg" onClick={() => void grabar()} disabled={estado === 'pidiendo'} className="min-w-40">
          {estado === 'grabada' ? <RotateCcw aria-hidden="true" /> : <Mic aria-hidden="true" />}
          {estado === 'pidiendo' ? 'Prendiendo el micrófono…' : estado === 'grabada' ? 'Grabarme otra vez' : 'Grabarme'}
        </Button>
      )}
      {estado === 'grabada' && url && (
        <Button size="lg" variant="outline" onClick={() => void new Audio(url).play()}>
          <Volume2 aria-hidden="true" />
          Escucharme
        </Button>
      )}
      <p role="status" className="sr-only">
        {estado === 'grabando' ? 'Grabando' : estado === 'grabada' ? 'Grabación lista' : ''}
      </p>
    </div>
  )
}
