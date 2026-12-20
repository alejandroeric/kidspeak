import { Check, Snail, Volume2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Amigos } from '@/components/amigos/Amigos'
import type { Emocion } from '@/components/katy/emociones'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { useVichu } from '@/components/vichu/useVichu'
import { Vichu } from '@/components/vichu/Vichu'
import type { TemaDeUnidad as Tema } from '@/contenido'
import type { Clip } from '@/voz/catalogo'
import { clipsExplicacion } from '@/voz/idiomas'
import { BotonAudio } from './BotonAudio'
import { ejemplosParaMirar } from './mision'
import type { Velocidad } from './useVoz'

type Decir = (texto: string, velocidad?: Velocidad, alTerminar?: () => void) => void
type Reproducir = (clips: Clip[], opciones?: { alTerminar?: () => void }) => void

/** Marca en amarillo las palabras clave del ejemplo. */
export function Resaltado({ texto, claves }: { texto: string; claves: readonly string[] }) {
  const patron = new RegExp(`(${claves.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`)
  return (
    <>
      {texto.split(patron).map((trozo, i) =>
        claves.includes(trozo) ? (
          <mark key={i} className="rounded bg-amarillo-claro px-1 text-tinta">
            {trozo}
          </mark>
        ) : (
          trozo
        ),
      )}
    </>
  )
}

function Encabezado({ children, katy = 'contenta' }: { children: ReactNode; katy?: Emocion }) {
  return (
    <div className="flex items-center gap-4">
      <Katy emocion={katy} tamano={96} decorativa />
      <div className="flex-1">{children}</div>
    </div>
  )
}

const BotonEscuchar = ({
  onEscuchar,
  etiqueta,
  onSonando,
}: {
  onEscuchar: (alTerminar: () => void) => void
  etiqueta: string
  onSonando?: (sonando: boolean) => void
}) => (
  <BotonAudio size="icon-sm" aria-label={etiqueta} className="shrink-0" onEscuchar={onEscuchar} onSonando={onSonando}>
    <Volume2 aria-hidden="true" />
  </BotonAudio>
)

/** Un ejemplo en inglés que dice Vichu: ella, sus parlantes (normal y Tortuga) y la oración. */
function EjemploDeVichu({ ejemplo, decir }: { ejemplo: Tema['partes'][number]['ejemplos'][number]; decir: Decir }) {
  const [hablando, avisar] = useVichu()
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Vichu hablando={hablando} tamano={52} className="shrink-0" />
      <BotonEscuchar onEscuchar={(fin) => decir(ejemplo.en, undefined, fin)} onSonando={avisar} etiqueta={`Escuchar a Vichu decir: ${ejemplo.en}`} />
      <BotonAudio
        size="icon-sm"
        aria-label={`Escuchar en modo Tortuga: ${ejemplo.en}`}
        title="Modo Tortuga"
        className="shrink-0"
        onEscuchar={(fin) => decir(ejemplo.en, 'lenta', fin)}
        onSonando={avisar}
      >
        <Snail aria-hidden="true" />
      </BotonAudio>
      {/* Si no entra al lado de los parlantes (celular), la oración baja entera a la línea de abajo. */}
      <p className="ml-1 min-w-48 flex-1">
        <span lang="en" className="font-titulo text-xl">
          <Resaltado texto={ejemplo.en} claves={ejemplo.clave} />
        </span>{' '}
        <span className="text-tinta-suave">({ejemplo.es})</span>
      </p>
    </div>
  )
}

// 1. Explorá: la regla, la analogía, cada parte con todos sus ejemplos, los errores típicos, las excepciones
// y en qué se diferencia del castellano.
export function Explora({ tema, decir, reproducir, onSeguir }: { tema: Tema; decir: Decir; reproducir: Reproducir; onSeguir: () => void }) {
  // Las explicaciones las lee Katy solo cuando ella toca el parlante.
  const leer = (id: string, texto: string) => (alTerminar: () => void) => reproducir(clipsExplicacion(id, texto, tema), { alTerminar })
  return (
    <section aria-labelledby="titulo-estacion" className="flex flex-col gap-6">
      <Encabezado katy="maestra">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-tinta-suave">{tema.nombreEs}</p>
          <BotonEscuchar onEscuchar={leer(`regla-${tema.id}`, tema.regla)} etiqueta="Escuchar a Katy leer la regla" />
        </div>
        <h2 id="titulo-estacion" className="mt-1 text-2xl md:text-3xl">
          {tema.regla}
        </h2>
      </Encabezado>
      <div className="flex items-start gap-3 rounded-2xl border-2 border-linea bg-superficie p-4">
        <p className="flex-1 text-lg">
          <strong>Pensalo así:</strong> {tema.analogia}
        </p>
        <BotonEscuchar onEscuchar={leer(`analogia-${tema.id}`, tema.analogia)} etiqueta="Escuchar a Katy leer la comparación" />
      </div>
      <ol className="flex flex-col gap-4">
        {tema.partes.map((parte) => {
          return (
            <li key={parte.id} className="rounded-2xl bg-superficie p-4">
              <h3 className="text-xl">{parte.titulo}</h3>
              <div className="mt-1 flex items-start gap-3">
                <p className="max-w-[60ch] flex-1">{parte.explicacion}</p>
                <BotonEscuchar
                  onEscuchar={leer(`explica-${tema.id}-${parte.id}`, parte.explicacion)}
                  etiqueta={`Escuchar a Katy explicar: ${parte.titulo}`}
                />
              </div>
              {parte.ejemplos.map((ejemplo) => (
                <EjemploDeVichu key={ejemplo.en} ejemplo={ejemplo} decir={decir} />
              ))}
            </li>
          )
        })}
      </ol>
      <section aria-labelledby="errores-tipicos" className="rounded-2xl bg-superficie p-4">
        <h3 id="errores-tipicos" className="text-xl">
          Ojo con estos errores
        </h3>
        <ul className="mt-2 flex flex-col gap-3">
          {tema.erroresTipicos.map((e) => (
            <li key={e.mal}>
              <p className="flex flex-wrap items-center gap-x-2">
                <X aria-hidden="true" className="size-5 shrink-0 text-auxiliar-borde" />
                <span className="sr-only">Mal:</span>
                <span lang="en" className="font-titulo text-lg line-through decoration-2">
                  {e.mal}
                </span>
                <Check aria-hidden="true" className="ml-2 size-5 shrink-0 text-turquesa" />
                <span className="sr-only">Bien:</span>
                <span lang="en" className="font-titulo text-lg">
                  {e.bien}
                </span>
              </p>
              <p className="text-tinta-suave">{e.porque}</p>
            </li>
          ))}
        </ul>
      </section>
      {tema.excepciones.length > 0 && (
        <section aria-labelledby="excepciones" className="rounded-2xl bg-superficie p-4">
          <h3 id="excepciones" className="text-xl">
            Las que no siguen la regla
          </h3>
          <ul className="mt-2 flex flex-col gap-1">
            {tema.excepciones.map((e) => (
              <li key={e.en}>
                <span lang="en" className="font-titulo text-lg">
                  {e.en}
                </span>{' '}
                <span className="text-tinta-suave">({e.es})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="en-castellano" className="rounded-2xl bg-superficie p-4">
        <h3 id="en-castellano" className="text-xl">
          En castellano es distinto
        </h3>
        <p className="mt-1">{tema.trampaDelEspanol}</p>
      </section>
      <div>
        <Button onClick={onSeguir}>Seguir</Button>
      </div>
    </section>
  )
}

// 2. Escuchá y mirá: seis ejemplos grandes, uno por vez.
export function Mira({ tema, decir, onSeguir }: { tema: Tema; decir: Decir; onSeguir: () => void }) {
  const ejemplos = ejemplosParaMirar(tema)
  const [i, setI] = useState(0)
  const ejemplo = ejemplos[i]
  const ultimo = i === ejemplos.length - 1
  const [hablando, avisar] = useVichu()
  return (
    <section aria-labelledby="titulo-estacion" className="flex flex-col gap-6">
      <Encabezado>
        <p className="text-sm text-tinta-suave">
          Ejemplo {i + 1} de {ejemplos.length}
        </p>
        <h2 id="titulo-estacion" className="text-2xl md:text-3xl">
          Escuchá y mirá
        </h2>
      </Encabezado>
      <div className="relative flex flex-col items-center gap-3 rounded-2xl border-[3px] border-linea bg-superficie px-4 pt-6 pb-10 text-center">
        <Vichu hablando={hablando} tamano={88} />
        <p lang="en" aria-live="polite" className="font-titulo text-4xl leading-tight md:text-5xl">
          <Resaltado texto={ejemplo.en} claves={ejemplo.clave} />
        </p>
        <p className="text-lg text-tinta-suave">{ejemplo.es}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <BotonAudio onEscuchar={(fin) => decir(ejemplo.en, 'normal', fin)} onSonando={avisar}>
          <Volume2 aria-hidden="true" />
          Escuchar
        </BotonAudio>
        <BotonAudio onEscuchar={(fin) => decir(ejemplo.en, 'lenta', fin)} onSonando={avisar}>
          <Snail aria-hidden="true" />
          Modo Tortuga
        </BotonAudio>
        <Button onClick={() => (ultimo ? onSeguir() : setI(i + 1))}>{ultimo ? 'Seguir' : 'Siguiente ejemplo'}</Button>
      </div>
    </section>
  )
}

// 5. Volvé a tu tarea: Katy anima a hacerla sola y resume lo practicado.
export function VolveATuTarea({ tema, practicados, onTerminar }: { tema: Tema; practicados: number; onTerminar: () => void }) {
  return (
    <section aria-labelledby="titulo-estacion" className="flex flex-col items-center gap-5 text-center">
      <Katy emocion="celebrando" tamano={160} decorativa />
      <h2 id="titulo-estacion" className="text-3xl md:text-4xl">
        Ahora hacé tu tarea vos sola. Ya sabés cómo.
      </h2>
      <p className="max-w-[50ch] text-lg">
        Practicaste {practicados} {practicados === 1 ? 'ejercicio' : 'ejercicios'} de <span lang="en">{tema.titulo}</span>. Acordate: {tema.regla}
      </p>
      <Button size="lg" onClick={onTerminar}>
        Terminar la Misión
      </Button>
      <Amigos grupo="salta" className="max-w-xs" />
    </section>
  )
}
