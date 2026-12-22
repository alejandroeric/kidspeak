import { Annoyed, Check, Frown, Meh, Mic, Rabbit, RotateCcw, Smile, Snail, Square, Volume2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { BotonAudio } from '@/mision/BotonAudio'
import { useLogros } from '@/stickers/contextoLogros'
import type { useVoz } from '@/mision/useVoz'
import { clipIngles, type Clip } from '@/voz/catalogo'
import { clipsExplicacion } from '@/voz/idiomas'
import { colorearPalabras, mensajeDeColores, peorColor, type Color, type PalabraColoreada } from './colores'
import type { Practica } from './practicas'
import { useEscucha } from './useEscucha'
import { hayGrabadora, useGrabadora } from './useGrabadora'

// Decir una palabra, una frase o un trabalenguas en tres pasos: escuchar el modelo, grabarse y comparar. La usan
// "Practicá cómo suena" y el cuaderno. Mientras graba se ve que el micrófono la escucha. Si la compu
// reconoce la voz, pinta cada palabra. Siempre termina igual: ella elige la carita de cómo le salió. Nunca rojo ni puntaje.

type Velocidad = 'lenta' | 'normal' | 'rapida'

const CARITAS = [
  { texto: 'Me salió bien', Icono: Smile, costo: false },
  { texto: 'Más o menos', Icono: Meh, costo: false },
  { texto: 'Me costó', Icono: Annoyed, costo: true },
  { texto: 'No me salió', Icono: Frown, costo: true },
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

type Props = {
  practica: Practica
  frase: string
  voz: ReturnType<typeof useVoz>
  /** Si el reconocimiento en la compu está listo: además de las caritas, colores por palabra. */
  reconoce: boolean
  /** "Palabra 2 de 4", si hay varias. */
  contador?: string
  /** Terminó con esta frase. `costo` (lo dijo ella, o algo quedó en naranja): va o vuelve al cuaderno. */
  onResultado: (costo: boolean) => void
}

/** Hay que montarla de nuevo (con `key`) para cada frase: así la grabación anterior se borra. */
export function DecirFrase({ practica, frase, voz, reconoce, contador, onResultado }: Props) {
  const [velocidad, setVelocidad] = useState<Velocidad>('normal')
  const maximo = practica.tipo !== 'sonido' && frase.includes(' ') ? 8 : 4
  const traduccion = practica.traducciones?.[frase]
  const grabadora = useGrabadora(maximo)
  const escucha = useEscucha(reconoce, maximo)
  const { estado, url } = grabadora
  const grabada = estado === 'grabada'
  const colores = grabada && escucha.escuchado?.tipo === 'ok' ? colorearPalabras(frase, escucha.escuchado.alternativas) : undefined
  const enNaranja = !!colores && peorColor(colores) === 'naranja'
  const pensando = grabada && reconoce && !escucha.escuchado

  const modelo: Clip = { ...clipIngles(frase, velocidad === 'lenta'), rapido: velocidad === 'rapida' }
  const propia: Clip[] = url ? [{ texto: '', idioma: 'en', url }] : []

  // El reconocedor arranca cuando ya está grabando (antes le disputaba el micrófono a la grabación).
  const alCambiar = useEffectEvent(() => {
    if (estado === 'grabando') escucha.empezar()
    if (estado !== 'grabada') return
    escucha.parar()
    if (!grabadora.muda) voz.reproducir([modelo, ...propia], { auto: true })
  })
  useEffect(() => alCambiar(), [estado])

  const logros = useLogros()
  function seguir(costo: boolean) {
    logros.practicar()
    if (grabada) logros.lograr('grabacion')
    if (practica.tipo === 'trabalenguas' && !costo) logros.lograr('trabalenguas')
    voz.parar()
    onResultado(costo)
  }

  return (
    <div className="flex flex-col gap-5">
      {practica.consejo && (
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
            onEscuchar={(fin) => voz.reproducir(clipsExplicacion(practica.id, practica.consejo ?? ''), { alTerminar: fin })}
          >
            <Volume2 aria-hidden="true" />
          </BotonAudio>
        </section>
      )}

      <section
        aria-label="Para decir"
        className="flex flex-col gap-5 rounded-3xl border-[3px] border-tinta bg-superficie p-5 text-tinta shadow-sticker"
      >
        <div>
          {contador && <p className="text-tinta-suave">{contador}</p>}
          <p lang="en" className="font-titulo text-4xl md:text-5xl">
            {frase}
          </p>
          {traduccion && <p className="mt-1 text-lg text-tinta-suave">{traduccion}</p>}
        </div>

        <Paso numero={1} titulo="Escuchá">
          <div className="flex flex-wrap items-center gap-3">
            <BotonAudio size="lg" aria-label={`Escuchar: ${frase}`} onEscuchar={(fin) => voz.reproducir([modelo], { alTerminar: fin })}>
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
        </Paso>

        <Paso numero={2} titulo="Grabate">
          <Grabar
            grabadora={grabadora}
            onGrabar={() => {
              voz.parar() // que el micrófono no grabe el modelo
              void grabadora.grabar()
            }}
          />
        </Paso>

        {(grabada || estado === 'sin-microfono' || estado === 'no-responde') && (
          <Paso numero={3} titulo={grabada ? 'Compará' : '¿Cómo te salió?'}>
            {grabada && (
              <div className="flex flex-wrap items-center gap-3">
                <BotonAudio size="lg" onEscuchar={(fin) => voz.reproducir([modelo, ...propia], { alTerminar: fin })}>
                  <Volume2 aria-hidden="true" />
                  Comparar
                </BotonAudio>
                <BotonAudio size="lg" onEscuchar={(fin) => voz.reproducir(propia, { alTerminar: fin })}>
                  <Volume2 aria-hidden="true" />
                  Escucharme
                </BotonAudio>
                <p className="w-full text-lg">En "Comparar" primero suena el modelo y después tu voz. ¿Suenan parecido?</p>
              </div>
            )}
            {pensando ? (
              <p role="status" className="text-lg">
                Estoy viendo qué se entendió…
              </p>
            ) : (
              <>
                {colores && <ComoSono colores={colores} conConsejo={!!practica.consejo} />}
                {escucha.escuchado?.tipo === 'no-escuche' && (
                  <p className="text-lg">La compu no entendió lo que dijiste. Grabate otra vez o elegí vos.</p>
                )}
                {grabada && !reconoce && <p className="text-tinta-suave">Acá la compu no puede corregirte: decidí vos cómo te salió.</p>}
                {grabada && <p className="font-titulo text-xl">¿Cómo te salió?</p>}
                <div role="group" aria-label="¿Cómo te salió?" className="flex flex-wrap gap-3">
                  {CARITAS.map(({ texto, Icono, costo }) => (
                    <Button key={texto} variant="outline" onClick={() => seguir(costo || enNaranja)}>
                      <Icono aria-hidden="true" />
                      {texto}
                    </Button>
                  ))}
                </div>
                <p className="text-tinta-suave">
                  {enNaranja ? 'La' : 'Si te costó o no te salió, la'} guardo en tu cuaderno para practicarla otro día.
                </p>
              </>
            )}
          </Paso>
        )}
      </section>
    </div>
  )
}

function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-xl">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tinta text-base text-superficie">{numero}</span>
        {titulo}
      </h2>
      {children}
    </div>
  )
}

/** Cada palabra con su color (y el nombre del color, para no depender solo de verlo). */
function ComoSono({ colores, conConsejo }: { colores: PalabraColoreada[]; conConsejo: boolean }) {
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
      <p className="text-lg">{mensajeDeColores(colores, conConsejo)}</p>
    </section>
  )
}

function Grabar({ grabadora, onGrabar }: { grabadora: ReturnType<typeof useGrabadora>; onGrabar: () => void }) {
  const { estado, volumen, muda, parar } = grabadora

  if (estado === 'sin-microfono' && !hayGrabadora())
    return <p className="rounded-2xl bg-noche/10 p-3 text-lg">Acá no puedo usar el micrófono. Decilo en voz alta y después elegí cómo te salió.</p>

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {estado === 'grabando' ? (
          <Button size="lg" variant="secondary" onClick={parar} className="min-w-40">
            <Square aria-hidden="true" className="fill-current" />
            Parar
          </Button>
        ) : (
          <Button size="lg" onClick={onGrabar} disabled={estado === 'pidiendo'} className="min-w-40">
            {estado === 'lista' || estado === 'pidiendo' ? <Mic aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
            {estado === 'lista'
              ? 'Grabarme'
              : estado === 'pidiendo'
                ? 'Prendiendo el micrófono…'
                : estado === 'grabada'
                  ? 'Grabarme otra vez'
                  : 'Probar otra vez'}
          </Button>
        )}
        {estado === 'grabando' && <Volumen volumen={volumen} />}
      </div>
      <div role="status" className="text-lg">
        {estado === 'pidiendo' && <p>Si el navegador pregunta por el micrófono, tocá "Permitir".</p>}
        {estado === 'grabando' && (
          <p className="flex items-center gap-2 rounded-2xl border-[3px] border-naranja-suave bg-amarillo-claro p-3 font-titulo text-xl">
            <span aria-hidden="true" className="size-4 shrink-0 rounded-full bg-auxiliar-borde motion-safe:animate-pulse" />
            Estoy grabando: ¡hablá ahora!
          </p>
        )}
        {estado === 'grabada' &&
          (muda ? (
            <p className="rounded-2xl border-[3px] border-amarillo-borde bg-amarillo-claro p-3">
              Grabé, pero casi no se escucha nada. Acercate al micrófono y grabate otra vez.
            </p>
          ) : (
            <p className="flex items-center gap-2 rounded-2xl border-[3px] border-verbo-borde bg-verbo p-3 font-titulo text-xl">
              <Check aria-hidden="true" className="size-6 shrink-0" />
              ¡Listo, ya te grabé!
            </p>
          ))}
        {estado === 'no-responde' && (
          <p className="rounded-2xl border-[3px] border-amarillo-borde bg-amarillo-claro p-3">
            El micrófono no prendió. Fijate si el navegador te pide permiso y probá otra vez, o decilo en voz alta y elegí cómo te salió.
          </p>
        )}
        {estado === 'sin-microfono' && (
          <p className="rounded-2xl border-[3px] border-amarillo-borde bg-amarillo-claro p-3">
            No puedo usar el micrófono. Pedile a un adulto que lo permita en el navegador, o decilo en voz alta y elegí cómo te salió.
          </p>
        )}
      </div>
    </div>
  )
}

/** Barritas que suben con su voz: muestran que el micrófono la está escuchando. */
function Volumen({ volumen }: { volumen: number }) {
  return (
    <span aria-hidden="true" className="flex h-10 items-end gap-1">
      {[0.03, 0.08, 0.16, 0.28, 0.45].map((desde, i) => (
        <span
          key={desde}
          className={`w-2.5 rounded-full border-2 border-verbo-borde ${volumen >= desde ? 'bg-verbo-borde' : 'bg-verbo'}`}
          style={{ height: `${40 + i * 15}%` }}
        />
      ))}
    </span>
  )
}
