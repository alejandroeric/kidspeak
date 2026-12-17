import { ArrowLeft, Download, Frown, Meh, Mic, Rabbit, RotateCcw, Smile, Snail, Square, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { BotonAudio } from '@/mision/BotonAudio'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { clipExplicacion, clipIngles } from '@/voz/catalogo'
import { colorearPalabras, mensajeDeColores, type Color, type PalabraColoreada } from './colores'
import { PRACTICAS_TRABALENGUAS, practicasDeSonidos, type Practica } from './practicas'
import { bajarIngles, disponibilidad, type Disponibilidad } from './reconocedor'
import { useEscucha } from './useEscucha'
import { useGrabadora } from './useGrabadora'

// "Practicá cómo suena": elige un sonido de sus temas o un trabalenguas, escucha el modelo
// (Tortuga, Normal o Conejo), se graba y se escucha. Si el navegador reconoce la voz dentro de la
// compu, cada palabra se pinta verde, amarillo o naranja suave; si no, elige con una carita cómo le
// salió. Sin puntajes ni rojo. Ni la grabación ni la voz salen de la compu.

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

const ESTILO_COLOR: Record<Color, { clase: string; texto: string }> = {
  verde: { clase: 'border-verbo-borde bg-verbo', texto: 'bien' },
  amarillo: { clase: 'border-amarillo-borde bg-amarillo-claro', texto: 'casi' },
  naranja: { clase: 'border-naranja-suave bg-naranja-suave/35', texto: 'a practicar' },
}

const VELOCIDADES = [
  { valor: 'lenta', texto: 'Tortuga', Icono: Snail },
  { valor: 'normal', texto: 'Normal', Icono: null },
  { valor: 'rapida', texto: 'Conejo', Icono: Rabbit },
] as const

export function PantallaPronunciacion({ preferencias, temas, onSalir }: Props) {
  const [elegida, setElegida] = useState<Practica | null>(null)
  const voz = useVoz(preferencias)
  const sonidos = practicasDeSonidos(temas)
  const [disp, setDisp] = useState<Disponibilidad>('no')

  useEffect(() => {
    let vigente = true
    void disponibilidad().then((d) => vigente && setDisp(d))
    return () => {
      vigente = false
    }
  }, [])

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
          <Practicar key={elegida.id} practica={elegida} voz={voz} reconoce={disp === 'lista'} onOtra={() => setElegida(null)} />
        ) : (
          <>
            {(disp === 'para-bajar' || disp === 'bajando') && <BajarIngles disp={disp} onCambio={setDisp} />}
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

/** Para el adulto: Chrome baja una vez el paquete de inglés para reconocer la voz dentro de la compu. */
function BajarIngles({ disp, onCambio }: { disp: Disponibilidad; onCambio: (d: Disponibilidad) => void }) {
  const [fallo, setFallo] = useState(false)
  return (
    <section aria-label="Colores por palabra" className="flex flex-col gap-2 rounded-3xl border-2 border-oro-luz/50 bg-noche/30 p-4">
      <p className="text-lg">
        Para que te diga cómo sonó cada palabra, la compu tiene que bajar el inglés una sola vez. Pedile a un adulto que toque el botón.
      </p>
      <p className="text-sm">Para el adulto: la voz se reconoce dentro de la compu y no se manda a ningún lado.</p>
      <Button
        variant="outline"
        className="self-start"
        disabled={disp === 'bajando'}
        onClick={() => {
          setFallo(false)
          onCambio('bajando')
          // Tiene que llamarse en el toque: el navegador no deja bajarlo solo.
          void bajarIngles().then(async (ok) => {
            if (!ok) setFallo(true)
            onCambio(await disponibilidad())
          })
        }}
      >
        <Download aria-hidden="true" />
        {disp === 'bajando' ? 'Bajando el inglés…' : 'Bajar el inglés'}
      </Button>
      {fallo && <p role="status">No se pudo bajar. Probá de nuevo más tarde; mientras tanto, se usan las caritas.</p>}
    </section>
  )
}

function Practicar({
  practica,
  voz,
  reconoce,
  onOtra,
}: {
  practica: Practica
  voz: ReturnType<typeof useVoz>
  /** Si el reconocimiento en la compu está listo: colores por palabra en vez de caritas. */
  reconoce: boolean
  onOtra: () => void
}) {
  const [n, setN] = useState(0)
  const [velocidad, setVelocidad] = useState<Velocidad>('normal')
  const [terminada, setTerminada] = useState(false)
  const maximo = practica.tipo === 'trabalenguas' ? 8 : 4
  const grabadora = useGrabadora(maximo)
  const escucha = useEscucha(reconoce, maximo)
  const frase = practica.frases[n]
  const colores = escucha.escuchado?.tipo === 'ok' ? colorearPalabras(frase, escucha.escuchado.alternativas) : undefined
  const ultima = n + 1 >= practica.frases.length

  function siguiente() {
    grabadora.olvidar()
    escucha.olvidar()
    if (!ultima) setN(n + 1)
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

        <Grabar
          grabadora={grabadora}
          onGrabar={() => {
            escucha.empezar()
            void grabadora.grabar()
          }}
          onParar={() => {
            grabadora.parar()
            escucha.parar()
          }}
        />

        {escucha.escuchado?.tipo === 'no-escuche' && (
          <p role="status" className="text-lg">
            No te escuché. Acercate al micrófono y probá otra vez.
          </p>
        )}

        {colores ? (
          <ComoSono colores={colores} ultima={ultima} onSiguiente={siguiente} />
        ) : (
          <div role="group" aria-label="¿Cómo te salió?" className="flex flex-col gap-2">
            <p className="text-lg">¿Cómo te salió?</p>
            <div className="flex flex-wrap gap-3">
              {CARITAS.map(({ valor, texto, Icono }) => (
                <Button key={valor} variant="outline" onClick={siguiente}>
                  <Icono aria-hidden="true" />
                  {texto}
                </Button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

/** Cada palabra con su color (y el nombre del color, para no depender solo de verlo). */
function ComoSono({ colores, ultima, onSiguiente }: { colores: PalabraColoreada[]; ultima: boolean; onSiguiente: () => void }) {
  return (
    <section aria-label="Cómo sonó" aria-live="polite" className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-2" lang="en">
        {colores.map((p, i) => (
          <li key={i} className={`rounded-xl border-[3px] px-3 py-1 font-titulo text-2xl ${ESTILO_COLOR[p.color].clase}`}>
            {p.palabra}
            <span className="sr-only" lang="es">
              : {ESTILO_COLOR[p.color].texto}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-lg">{mensajeDeColores(colores)}</p>
      <Button onClick={onSiguiente} className="self-start">
        {ultima ? 'Terminar' : 'Siguiente'}
      </Button>
    </section>
  )
}

function Grabar({ grabadora, onGrabar, onParar }: { grabadora: ReturnType<typeof useGrabadora>; onGrabar: () => void; onParar: () => void }) {
  const { estado, url } = grabadora

  if (estado === 'sin-microfono')
    return (
      <p role="status" className="rounded-2xl bg-noche/10 p-3 text-lg">
        No puedo usar el micrófono. Decilo en voz alta y después elegí cómo te salió.
      </p>
    )

  return (
    <div className="flex flex-wrap items-center gap-3">
      {estado === 'grabando' ? (
        <Button size="lg" variant="secondary" onClick={onParar} className="min-w-40">
          <Square aria-hidden="true" className="fill-current motion-safe:animate-pulse" />
          Parar
        </Button>
      ) : (
        <Button size="lg" onClick={onGrabar} disabled={estado === 'pidiendo'} className="min-w-40">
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
