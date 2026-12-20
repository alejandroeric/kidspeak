import { Languages, Pause, Play, Snail, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { Amigos } from '@/components/amigos/Amigos'
import { Katy } from '@/components/katy/Katy'
import type { Emocion } from '@/components/katy/emociones'
import { Tilde } from '@/components/ui/pildora'
import { Button } from '@/components/ui/button'
import type { CuentoDeUnidad as DatosCuento } from '@/contenido'
import { cn } from '@/lib/utils'
import { clipsALaPrimera, clipsDeAnimo, clipsDeFestejo, type Clip, type IdiomaKaty } from '@/voz/catalogo'
import { audioDeCuento, escenaDeCuento, esCorrecta, significado, trozosDeOracion } from './datosCuento'
import { useLecturaCuento } from './useLecturaCuento'
import type { Velocidad } from './useVoz'

type Props = {
  cuento: DatosCuento
  /** en-US o en-GB: la voz de la compu, si el cuento no tiene grabación. */
  acento: string
  idiomaKaty: IdiomaKaty
  reproducir: (clips: Clip[], opciones?: { auto?: boolean }) => void
  /** Calla a Katy antes de que suene el cuento. */
  pararVoz: () => void
  onSeguir: () => void
}

// Estación Cuento: un cuento corto del tema para leer (tocando las palabras) y escuchar con la
// palabra que suena resaltada; después, 5 preguntas de comprensión. No llama a la IA.
export function EstacionCuento({ cuento, acento, idiomaKaty, reproducir, pararVoz, onSeguir }: Props) {
  const oraciones = cuento.oraciones.map((o) => o.en)
  const lector = useLecturaCuento(oraciones, audioDeCuento(cuento), acento)
  const escena = escenaDeCuento(cuento)
  const [velocidad, setVelocidad] = useState<Velocidad>('normal')
  const [castellano, setCastellano] = useState(false)
  const [elegida, setElegida] = useState<{ i: number; texto: string } | null>(null)
  const [preguntas, setPreguntas] = useState(false)

  function tocarPalabra(i: number, texto: string) {
    pararVoz()
    setElegida({ i, texto })
    lector.escucharPalabra(i, texto, velocidad)
  }

  function escuchar() {
    if (lector.sonando) return lector.parar()
    pararVoz()
    lector.escuchar(velocidad)
  }

  return (
    <section aria-labelledby="titulo-estacion" className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        {/* En las preguntas, Katy está al lado de cada pregunta. */}
        {!preguntas && <Katy emocion="contenta" tamano={96} decorativa />}
        <div className="flex-1">
          <p className="text-sm text-tinta-suave">Cuento</p>
          <h2 id="titulo-estacion" lang="en" className="text-2xl md:text-3xl">
            {cuento.titulo}
          </h2>
          <p className="text-tinta-suave">{cuento.tituloEs}</p>
        </div>
      </div>

      {preguntas ? (
        <Preguntas
          cuento={cuento}
          idiomaKaty={idiomaKaty}
          reproducir={(clips) => {
            lector.parar()
            reproducir(clips, { auto: true })
          }}
          escucharOracion={(k) => {
            pararVoz()
            lector.escucharOracion(k, velocidad)
          }}
          onTerminar={onSeguir}
        />
      ) : (
        <>
          {escena ? (
            <img
              src={`${import.meta.env.BASE_URL}img/cuentos/${escena.archivo}.webp`}
              alt={escena.alt}
              width={1200}
              height={675}
              draggable={false}
              className="h-auto w-full rounded-2xl border-[3px] border-linea"
            />
          ) : (
            <Amigos grupo="saluda" className="mx-auto max-w-sm" />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" variant="outline" onClick={escuchar} aria-pressed={lector.sonando}>
              {lector.sonando ? <Pause aria-hidden /> : <Play aria-hidden />}
              {lector.sonando ? 'Pausa' : 'Escuchar el cuento'}
            </Button>
            <div role="group" aria-label="Velocidad" className="flex gap-2">
              {(['normal', 'lenta'] as const).map((v) => (
                <Button
                  key={v}
                  size="sm"
                  // La velocidad elegida brilla en dorado, como los demás botones de audio.
                  variant={velocidad === v ? 'medalla' : 'outline'}
                  aria-pressed={velocidad === v}
                  onClick={() => {
                    setVelocidad(v)
                    if (lector.sonando) lector.parar()
                  }}
                >
                  {v === 'lenta' && <Snail aria-hidden />}
                  {v === 'lenta' ? 'Tortuga' : 'Normal'}
                </Button>
              ))}
            </div>
            <Button size="sm" variant={castellano ? 'secondary' : 'outline'} aria-pressed={castellano} onClick={() => setCastellano(!castellano)}>
              <Languages aria-hidden />
              {castellano ? 'Ocultar castellano' : 'Ver en castellano'}
            </Button>
          </div>

          <p className="text-tinta-suave">Tocá una palabra para escucharla y ver qué significa.</p>
          <div aria-live="polite" className="min-h-14 rounded-2xl bg-amarillo-claro px-4 py-3 text-lg">
            {elegida ? (
              <>
                <span lang="en" className="font-titulo text-xl">
                  {elegida.texto}
                </span>{' '}
                = {significado(cuento, elegida.texto) ?? '—'}
              </>
            ) : (
              <span className="text-tinta-suave">Acá aparece lo que significa.</span>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border-[3px] border-linea bg-superficie p-4 md:p-6">
            {lector.partes.map((partes, k) => (
              <div key={k} className={cn('rounded-xl px-2 py-1 transition-colors', lector.lectura.oracion === k && 'bg-turquesa-claro')}>
                <p lang="en" className="font-titulo text-xl leading-relaxed md:text-2xl">
                  {trozosDeOracion(partes).map((t, n) =>
                    'espacio' in t ? (
                      t.espacio
                    ) : (
                      <span key={n} className="whitespace-nowrap">
                        {t.antes}
                        <button
                          type="button"
                          onClick={() => tocarPalabra(t.palabra.i, t.palabra.texto)}
                          aria-label={`${t.palabra.texto}: escuchar y ver qué significa`}
                          className={cn(
                            'cursor-pointer rounded-md px-0.5 underline decoration-oro-luz/60 decoration-dotted underline-offset-4 hover:bg-amarillo-claro focus-visible:outline-3 focus-visible:outline-noche',
                            lector.lectura.palabra === t.palabra.i && 'bg-oro-luz text-tinta no-underline',
                            elegida?.i === t.palabra.i && lector.lectura.palabra !== t.palabra.i && 'bg-amarillo-claro',
                          )}
                        >
                          {t.palabra.texto}
                        </button>
                        {t.despues}
                      </span>
                    ),
                  )}
                </p>
                {castellano && <p className="text-tinta-suave">{cuento.oraciones[k].es}</p>}
              </div>
            ))}
          </div>

          <div>
            <Button
              onClick={() => {
                lector.parar()
                setPreguntas(true)
              }}
            >
              Ir a las preguntas
            </Button>
          </div>
        </>
      )}
    </section>
  )
}

type PropsPreguntas = {
  cuento: DatosCuento
  idiomaKaty: IdiomaKaty
  reproducir: (clips: Clip[]) => void
  escucharOracion: (k: number) => void
  onTerminar: () => void
}

// Las preguntas, de a una. Equivocarse nunca se marca en rojo: Katy muestra dónde está la respuesta.
function Preguntas({ cuento, idiomaKaty, reproducir, escucharOracion, onTerminar }: PropsPreguntas) {
  const [n, setN] = useState(0)
  const [descartadas, setDescartadas] = useState<(number | boolean)[]>([])
  const [acierto, setAcierto] = useState<number | boolean | null>(null)
  const [verEs, setVerEs] = useState(false)
  const [emocion, setEmocion] = useState<Emocion>('contenta')
  const p = cuento.preguntas[n]
  const ultima = n === cuento.preguntas.length - 1

  function responder(r: number | boolean) {
    if (esCorrecta(p, r)) {
      setAcierto(r)
      setEmocion('celebrando')
      reproducir(descartadas.length === 0 ? clipsALaPrimera(idiomaKaty) : clipsDeFestejo(idiomaKaty))
      return
    }
    setDescartadas([...descartadas, r])
    setEmocion('animando')
    reproducir(clipsDeAnimo(idiomaKaty))
  }

  function siguiente() {
    if (ultima) return onTerminar()
    setN(n + 1)
    setDescartadas([])
    setAcierto(null)
    setVerEs(false)
    setEmocion('contenta')
  }

  const opciones: { valor: number | boolean; texto: string; ayuda?: string }[] =
    p.tipo === 'opciones'
      ? p.opciones.map((texto, i) => ({ valor: i, texto }))
      : [
          { valor: true, texto: 'True', ayuda: 'Verdadero' },
          { valor: false, texto: 'False', ayuda: 'Falso' },
        ]
  const enunciado = p.tipo === 'opciones' ? { en: p.pregunta, es: p.preguntaEs } : { en: p.afirmacion, es: p.afirmacionEs }
  const oracion = cuento.oraciones[p.oracion]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Katy emocion={emocion} tamano={72} decorativa />
        <div>
          <p className="text-sm text-tinta-suave">
            Pregunta {n + 1} de {cuento.preguntas.length}
            {p.tipo === 'vf' && ' · ¿Es verdad o no?'}
          </p>
          <h3 lang="en" className="text-2xl md:text-3xl">
            {enunciado.en}
          </h3>
          {verEs ? (
            <p className="text-tinta-suave">{enunciado.es}</p>
          ) : (
            <Button size="sm" variant="ghost" className="-ml-3" onClick={() => setVerEs(true)}>
              <Languages aria-hidden />
              ¿Qué dice?
            </Button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Respuestas" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {opciones.map((o) => {
          const esta = acierto === o.valor
          return (
            <Button
              key={String(o.valor)}
              variant={esta ? 'secondary' : 'outline'}
              size="lg"
              disabled={acierto !== null || descartadas.includes(o.valor)}
              className={cn('justify-start', esta && 'disabled:opacity-100 disabled:grayscale-0')}
              onClick={() => responder(o.valor)}
            >
              <Tilde visible={esta} />
              <span lang="en">{o.texto}</span>
              {o.ayuda && <span className="text-base font-normal opacity-75">({o.ayuda})</span>}
            </Button>
          )
        })}
      </div>

      <div role="status" aria-live="polite" className="min-h-7 font-titulo text-xl">
        {acierto !== null ? '¡Muy bien!' : descartadas.length > 0 ? 'Casi. Mirá esta parte del cuento y probá otra vez.' : ''}
      </div>

      {descartadas.length > 0 && acierto === null && (
        <aside className="flex items-start gap-3 rounded-2xl border-2 border-amarillo-borde bg-amarillo-claro p-4">
          <Button
            variant="medalla"
            size="icon-sm"
            className="shrink-0"
            aria-label="Escuchar esta parte del cuento"
            onClick={() => escucharOracion(p.oracion)}
          >
            <Volume2 aria-hidden />
          </Button>
          <p>
            <span lang="en" className="font-titulo text-xl">
              {oracion.en}
            </span>
            <br />
            <span className="text-tinta-suave">{oracion.es}</span>
          </p>
        </aside>
      )}

      {acierto !== null && (
        <div>
          <Button onClick={siguiente}>{ultima ? 'Terminé el cuento' : 'Siguiente pregunta'}</Button>
        </div>
      )}
    </div>
  )
}
