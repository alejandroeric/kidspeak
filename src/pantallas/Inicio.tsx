import { BookOpen, Camera, Check, Cloud, CloudOff, Gamepad2, Info, LoaderCircle, Mic, Settings, Sticker } from 'lucide-react'
import type { ReactNode } from 'react'
import { amigoDelTema } from '@/components/amigos/amigoDelTema'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { TEMAS, type IdTema } from '@/contenido'
import { ordenDeEstudio } from '@/contenido/grafo'
import { temaPorId } from '@/mision/mision'
import type { Perfil } from '@/perfil/perfil'

export type EstadoNube = 'guardado' | 'sincronizando' | 'sin-conexion'

const TEXTO_NUBE: Record<EstadoNube, string> = {
  guardado: 'Todo guardado en la nube',
  sincronizando: 'Guardando en la nube…',
  'sin-conexion': 'Sin internet: se guarda en esta compu y se sube cuando vuelva',
}

type Props = {
  perfil: Perfil
  estadoNube: EstadoNube
  onModoAdulto: () => void
  /** El botón "i": abre "¿Cómo funciona?". */
  onComoFunciona: () => void
  temasHechos: readonly string[]
  onElegirTema: (tema: IdTema) => void
  /** Temas que cargó la alumna (uno por tema, el más nuevo). */
  misTemas: readonly MiTema[]
  onElegirMiTema: (id: string) => void
  onCargarTarea: () => void
  /** "Mi cuaderno de repaso": cuántas cosas tocan hoy, o null si el cuaderno está vacío. */
  paraRepasarHoy: number | null
  onRepasar: () => void
  /** "Practicá cómo suena". */
  onPronunciar: () => void
  /** "Jugar en inglés": si ya practicó algún tema con qué jugar. */
  hayJuegos: boolean
  onJugar: () => void
  /** "Mi álbum de stickers": cuántos ganó. */
  stickersGanados: number
  onAlbum: () => void
}

export type MiTema = { id: string; tema: string; titulo: string; nombreEs: string }

function TarjetaTema({
  id,
  titulo,
  nombreEs,
  hecho,
  onClick,
  children,
}: {
  /** El tema: decide qué amigo de Katy saluda en la tarjeta. */
  id: string
  titulo: string
  nombreEs: string
  hecho: boolean
  onClick: () => void
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-full w-full items-center gap-3 rounded-2xl border-[3px] border-tinta bg-superficie p-4 text-left shadow-sticker transition-transform duration-100 hover:bg-amarillo-claro active:translate-y-[3px] active:shadow-sticker-hundido motion-reduce:transition-none"
    >
      <img
        src={`${import.meta.env.BASE_URL}img/amigos/${amigoDelTema(id)}.webp`}
        alt=""
        width={64}
        height={64}
        draggable={false}
        className="shrink-0"
      />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="flex w-full flex-wrap items-center justify-between gap-x-2">
          <span lang="en" className="font-titulo text-2xl">
            {titulo}
          </span>
          {hecho && (
            <span className="flex items-center gap-1 rounded-full bg-turquesa px-2 py-0.5 text-sm text-white">
              <Check aria-hidden="true" className="size-4" strokeWidth={3} />
              Hecha
            </span>
          )}
        </span>
        <span className="text-tinta-suave">{nombreEs}</span>
        {children}
      </span>
    </button>
  )
}

// Pantalla de inicio de la alumna: lo primero es cargar la tarea; abajo, sus temas y los de siempre.
export function Inicio({
  perfil,
  estadoNube,
  onModoAdulto,
  onComoFunciona,
  temasHechos,
  onElegirTema,
  misTemas,
  onElegirMiTema,
  onCargarTarea,
  paraRepasarHoy,
  onRepasar,
  onPronunciar,
  hayJuegos,
  onJugar,
  stickersGanados,
  onAlbum,
}: Props) {
  const Icono = estadoNube === 'guardado' ? Cloud : estadoNube === 'sincronizando' ? LoaderCircle : CloudOff
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 md:px-8">
      <header className="flex items-center justify-between gap-4">
        <p role="status" className="flex items-center gap-2 text-sm text-tinta-suave">
          <Icono aria-hidden="true" className="size-5" />
          {TEXTO_NUBE[estadoNube]}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={onComoFunciona} aria-label="¿Cómo funciona?" title="¿Cómo funciona?">
            <Info aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" onClick={onModoAdulto}>
            <Settings aria-hidden="true" />
            Modo adulto
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-8 py-8">
        <div className="flex items-center gap-4">
          <Katy emocion="contenta" tamano={120} />
          <div>
            <h1 className="text-4xl md:text-5xl">¡Hola, {perfil.apodo}!</h1>
            <p className="mt-1 text-lg">¿Qué tenés de tarea de inglés? Mostrámela y practicamos juntas.</p>
          </div>
        </div>

        <Button size="lg" onClick={onCargarTarea} className="self-start">
          <Camera aria-hidden="true" />
          Cargar mi tarea
        </Button>

        {paraRepasarHoy !== null && (
          <section aria-labelledby="mi-cuaderno" className="flex flex-col gap-2 rounded-3xl border-2 border-oro-luz/50 bg-noche/30 p-4">
            <h2 id="mi-cuaderno" className="flex items-center gap-2 text-2xl">
              <BookOpen aria-hidden="true" className="size-6" />
              Mi cuaderno de repaso
            </h2>
            {paraRepasarHoy > 0 ? (
              <>
                <p className="text-lg">Hoy {paraRepasarHoy === 1 ? 'tenés 1 cosa' : `tenés ${paraRepasarHoy} cosas`} para repasar. Es un ratito.</p>
                <Button variant="outline" onClick={onRepasar} className="self-start">
                  Repasar ahora
                </Button>
              </>
            ) : (
              <p className="text-lg">Hoy no toca nada. Lo que practicaste vuelve en unos días.</p>
            )}
          </section>
        )}

        <section aria-labelledby="como-suena" className="flex flex-col gap-2 rounded-3xl border-2 border-oro-luz/50 bg-noche/30 p-4">
          <h2 id="como-suena" className="flex items-center gap-2 text-2xl">
            <Mic aria-hidden="true" className="size-6" />
            Practicá cómo suena
          </h2>
          <p className="text-lg">Palabras de tus temas y trabalenguas para decir en voz alta.</p>
          <Button variant="outline" onClick={onPronunciar} className="self-start">
            Practicar
          </Button>
        </section>

        <section aria-labelledby="jugar" className="flex flex-col gap-2 rounded-3xl border-2 border-oro-luz/50 bg-noche/30 p-4">
          <h2 id="jugar" className="flex items-center gap-2 text-2xl">
            <Gamepad2 aria-hidden="true" className="size-6" />
            Jugar en inglés
          </h2>
          {hayJuegos ? (
            <>
              <p className="text-lg">Memoria, Atrapá la palabra y Escuchá y tocá, con las palabras de tus temas.</p>
              <Button variant="outline" onClick={onJugar} className="self-start">
                Jugar
              </Button>
            </>
          ) : (
            <p className="text-lg">Cuando termines tu primera Misión o cargues una tarea, se abren los juegos.</p>
          )}
        </section>

        <section aria-labelledby="mi-album" className="flex flex-col gap-2 rounded-3xl border-2 border-oro-luz/50 bg-noche/30 p-4">
          <h2 id="mi-album" className="flex items-center gap-2 text-2xl">
            <Sticker aria-hidden="true" className="size-6" />
            Mi álbum de stickers
          </h2>
          <p className="text-lg">
            {stickersGanados === 0
              ? 'Practicando ganás stickers de Katy. ¡Mirá cuáles hay!'
              : `Tenés ${stickersGanados} ${stickersGanados === 1 ? 'sticker' : 'stickers'}.`}
          </p>
          <Button variant="outline" onClick={onAlbum} className="self-start">
            Ver mi álbum
          </Button>
        </section>

        {misTemas.length > 0 && (
          <section aria-labelledby="mis-temas" className="flex flex-col gap-3">
            <h2 id="mis-temas" className="text-2xl">
              Mis temas
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {misTemas.map((t) => (
                <li key={t.id}>
                  <TarjetaTema
                    id={t.tema}
                    titulo={t.titulo}
                    nombreEs={t.nombreEs}
                    hecho={temasHechos.includes(t.tema)}
                    onClick={() => onElegirMiTema(t.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="otros-temas" className="flex flex-col gap-3">
          <h2 id="otros-temas" className="text-2xl">
            Otros temas para practicar
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {ordenDeEstudio(TEMAS).map((id) => {
              const tema = temaPorId(id)
              const hecho = temasHechos.includes(id)
              const faltan = tema.prerrequisitos.filter((p) => !temasHechos.includes(p))
              return (
                <li key={id}>
                  <TarjetaTema id={id} titulo={tema.titulo} nombreEs={tema.nombreEs} hecho={hecho} onClick={() => onElegirTema(id)}>
                    {faltan.length > 0 && (
                      <span className="mt-1 flex items-center gap-1 text-sm">
                        <Info aria-hidden="true" className="size-4" />
                        Conviene antes: <span lang="en">{faltan.map((f) => temaPorId(f).titulo).join(', ')}</span>
                      </span>
                    )}
                  </TarjetaTema>
                </li>
              )
            })}
          </ul>
        </section>
      </main>
    </div>
  )
}
