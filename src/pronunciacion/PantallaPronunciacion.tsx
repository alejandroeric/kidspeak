import { ArrowLeft, Download } from 'lucide-react'
import { useState } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { useVoz } from '@/mision/useVoz'
import type { TemaParaJugar } from '@/juegos/PantallaJuegos'
import { anotarVistas, leerVistas } from '@/juegos/nivelJuegos'
import type { TrabalenguasDelTema } from '@/unidades/trabalenguas'
import type { Preferencias } from '@/perfil/perfil'
import { DecirFrase } from './DecirFrase'
import { practicaDelTema } from './delTema'
import { PRACTICAS_TRABALENGUAS, practicasDeSonidos, tandaDeTrabalenguas, type Practica } from './practicas'
import { bajarIngles, disponibilidad, type Disponibilidad } from './reconocedor'
import { useDisponibilidad } from './useEscucha'

// "Practicá cómo suena": elige un tema (palabras y frases), un sonido o un trabalenguas, escucha el modelo
// (Tortuga, Normal o Conejo), se graba y compara (DecirFrase). Lo que le cuesta va al cuaderno.
// Ni la grabación ni la voz salen de la compu.

type Props = {
  perfilId: string
  /** Todos los temas, los de sus tareas primero: de ahí salen las palabras y frases. */
  paraDecir: readonly TemaParaJugar[]
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo'>
  /** Los temas que trabajó (hechos o cargados): de ahí salen los sonidos. */
  temas: readonly string[]
  /** Los que escribió la IA para cada tema. */
  trabalenguas: readonly TrabalenguasDelTema[]
  /** Los temas (id) cuyos trabalenguas se están escribiendo ahora. */
  escribiendo: readonly string[]
  /** Empezó a practicar un tema: si no tiene trabalenguas, se piden por detrás. */
  onPracticarTema: (tema: TemaParaJugar) => void
  /** Le costó decir algo: va al cuaderno. */
  onCosto: (practica: Practica, frase: string) => void
  onSalir: () => void
}

export function PantallaPronunciacion({
  perfilId,
  paraDecir,
  preferencias,
  temas,
  trabalenguas,
  escribiendo,
  onPracticarTema,
  onCosto,
  onSalir,
}: Props) {
  const [elegida, setElegida] = useState<Practica | null>(null)
  /** Si eligió un tema, cuál: para recordar lo que ya dijo y traerle otras cosas la próxima vez. */
  const [tema, setTema] = useState<string | null>(null)
  const voz = useVoz(preferencias)
  const sonidos = practicasDeSonidos(temas)
  const [disp, setDisp] = useDisponibilidad()

  function elegirTema(t: TemaParaJugar) {
    setTema(t.clave)
    setElegida(practicaDelTema(t.titulo, t.misiones, leerVistas(perfilId, t.clave, 'decir')))
    onPracticarTema(t)
  }
  // Los de cada tema se guardan por el tema y no por la tarea.
  const idTema = (t: TemaParaJugar) => t.misiones[0]?.tema.id
  const conTrabalenguas = paraDecir.flatMap((t) => {
    const lista = trabalenguas.find((x) => x.tema === idTema(t))?.contenido ?? []
    return lista.length ? [{ tema: t, lista }] : []
  })
  const enCamino = paraDecir.filter((t) => escribiendo.includes(idTema(t)))
  function elegirTrabalenguas({ tema: t, lista }: (typeof conTrabalenguas)[number]) {
    const clave = `trabalenguas-${idTema(t)}`
    setTema(clave)
    setElegida(tandaDeTrabalenguas(t.titulo, lista, leerVistas(perfilId, clave, 'decir')))
  }
  function volver() {
    setTema(null)
    setElegida(null)
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 md:px-8">
      <header>
        <Button variant="ghost" size="sm" onClick={elegida ? volver : onSalir}>
          <ArrowLeft aria-hidden="true" />
          {elegida ? 'Elegir otra' : 'Volver'}
        </Button>
      </header>

      <main className="flex flex-col gap-6 py-6">
        <div className="flex items-center gap-4">
          <Katy emocion="escuchando" tamano={96} />
          <div>
            <h1 className="text-4xl md:text-5xl">Practicá cómo suena</h1>
            <p className="mt-1 text-lg">
              {elegida ? 'Escuchá, grabate y compará.' : 'Elegí un tema, un sonido o un trabalenguas: escuchás cómo suena, te grabás y comparás.'}
            </p>
          </div>
        </div>

        {elegida ? (
          <Practicar
            key={elegida.id}
            practica={elegida}
            voz={voz}
            reconoce={disp === 'lista'}
            onCosto={onCosto}
            onDicha={(f) => tema && anotarVistas(perfilId, tema, 'decir', [f])}
            onOtra={volver}
          />
        ) : (
          <>
            {(disp === 'para-bajar' || disp === 'bajando') && <BajarIngles disp={disp} onCambio={setDisp} />}
            {paraDecir.length > 0 && (
              <section aria-labelledby="palabras-y-frases" className="flex flex-col gap-3">
                <h2 id="palabras-y-frases" className="text-2xl">
                  Palabras y frases de un tema
                </h2>
                <p className="text-lg">Cada vez que entrás, salen otras.</p>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {paraDecir.map((t) => (
                    <li key={t.clave}>
                      <Tarjeta titulo={t.titulo} tituloEnIngles detalle={t.nombreEs} onClick={() => elegirTema(t)} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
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
              {enCamino.map((t) => (
                <p key={t.clave} role="status" className="text-lg">
                  Katy está escribiendo trabalenguas de <span lang="en">{t.titulo}</span>. En un ratito aparecen acá.
                </p>
              ))}
              {conTrabalenguas.length > 0 && (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {conTrabalenguas.map((x) => (
                    <li key={x.tema.clave}>
                      <Tarjeta
                        titulo={x.tema.titulo}
                        tituloEnIngles
                        detalle={`${x.lista.length} trabalenguas de este tema`}
                        onClick={() => elegirTrabalenguas(x)}
                      />
                    </li>
                  ))}
                </ul>
              )}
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
          {p.tipo === 'sonido' ? (
            <Tarjeta titulo={p.titulo} detalle={p.frases.join(', ')} detalleEnIngles onClick={() => onElegir(p)} />
          ) : (
            <Tarjeta titulo={p.titulo} tituloEnIngles detalle={p.traducciones?.[p.titulo]} onClick={() => onElegir(p)} />
          )}
        </li>
      ))}
    </ul>
  )
}

function Tarjeta(props: { titulo: string; tituloEnIngles?: boolean; detalle?: string; detalleEnIngles?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="flex h-full w-full flex-col items-start gap-1 rounded-2xl border-[3px] border-tinta bg-superficie p-4 text-left text-tinta shadow-sticker transition-transform duration-100 hover:bg-amarillo-claro active:translate-y-[3px] active:shadow-sticker-hundido motion-reduce:transition-none"
    >
      <span lang={props.tituloEnIngles ? 'en' : undefined} className="font-titulo text-xl">
        {props.titulo}
      </span>
      {props.detalle && (
        <span lang={props.detalleEnIngles ? 'en' : undefined} className="text-tinta-suave">
          {props.detalle}
        </span>
      )}
    </button>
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
  onCosto,
  onDicha,
  onOtra,
}: {
  practica: Practica
  voz: ReturnType<typeof useVoz>
  reconoce: boolean
  onCosto: (practica: Practica, frase: string) => void
  /** Ya la dijo, le haya salido o no. */
  onDicha: (frase: string) => void
  onOtra: () => void
}) {
  const [n, setN] = useState(0)
  /** Las que fueron al cuaderno en esta vuelta. */
  const [guardadas, setGuardadas] = useState<string[]>([])
  const total = practica.frases.length
  const ultimaGuardada = n > 0 && guardadas.includes(practica.frases[n - 1]) ? practica.frases[n - 1] : undefined

  if (n >= total)
    return (
      <section
        aria-live="polite"
        className="flex flex-col items-center gap-4 rounded-3xl border-[3px] border-tinta bg-superficie p-6 text-center text-tinta shadow-sticker"
      >
        <Katy emocion="celebrando" tamano={120} />
        <p className="font-titulo text-2xl">¡Lo dijiste todo en voz alta!</p>
        {guardadas.length > 0 ? (
          <p className="text-lg">
            Guardé en tu cuaderno para practicar otro día: <strong lang="en">{guardadas.join(', ')}</strong>
          </p>
        ) : (
          <p className="text-lg">Cuanto más lo decís, más fácil sale.</p>
        )}
        <Button size="lg" onClick={onOtra}>
          Practicar otra cosa
        </Button>
      </section>
    )

  const frase = practica.frases[n]
  const deEsta = practica.deFrase?.[frase] ?? practica
  return (
    <>
      <p role="status" className="text-lg empty:hidden">
        {ultimaGuardada && (
          <>
            Guardé <strong lang="en">{ultimaGuardada}</strong> en tu cuaderno.
          </>
        )}
      </p>
      <DecirFrase
        key={n}
        practica={deEsta}
        frase={frase}
        voz={voz}
        reconoce={reconoce}
        contador={
          total > 1
            ? `${practica.tipo === 'trabalenguas' ? 'Trabalenguas' : frase.includes(' ') ? 'Frase' : 'Palabra'} ${n + 1} de ${total}`
            : undefined
        }
        onResultado={(costo) => {
          onDicha(frase)
          if (costo) {
            onCosto(deEsta, frase)
            setGuardadas([...guardadas, frase])
          }
          setN(n + 1)
        }}
      />
    </>
  )
}
