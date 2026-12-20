import { ArrowLeft, CalendarCheck, Volume2 } from 'lucide-react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { BotonAudio } from '@/mision/BotonAudio'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { clipIngles } from '@/voz/catalogo'
import { ALBUM, imagenDeSticker, type Logro } from './catalogo'

// "Mi álbum de stickers": los que ganó, a color, y los que faltan como silueta con la pista de cómo
// ganarlos. Nada se pierde ni hay rachas: los días se cuentan en total.

const SECCIONES: { titulo: string; logros: Logro[] }[] = [
  { titulo: 'Días practicando', logros: ['dias'] },
  { titulo: 'Primeras veces', logros: ['primera-tarea', 'pregunto'] },
  { titulo: 'Cuentos, repasos y tu voz', logros: ['cuento', 'cuaderno-al-dia', 'grabacion'] },
  { titulo: 'Misiones', logros: ['mision'] },
  { titulo: 'Temas dominados', logros: ['tema-dominado'] },
  { titulo: 'Trabalenguas', logros: ['trabalenguas'] },
  { titulo: 'Juegos', logros: ['primer-juego', 'memoria-perfecta', 'atrapa-perfecto', 'escucha-perfecto'] },
]

type Props = {
  ganados: readonly string[]
  diasPracticados: number
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo'>
  onVolver: () => void
}

export function Album({ ganados, diasPracticados, preferencias, onVolver }: Props) {
  const { reproducir } = useVoz(preferencias)
  const tiene = new Set(ganados)
  const cuantos = ALBUM.filter((s) => tiene.has(s.id)).length

  return (
    <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-6 md:px-8">
      <header>
        <Button variant="ghost" size="sm" onClick={onVolver}>
          <ArrowLeft aria-hidden="true" />
          Volver
        </Button>
      </header>

      <main className="flex flex-col gap-6 py-6">
        <div className="flex items-center gap-4">
          <Katy emocion="celebrando" tamano={96} />
          <div>
            <h1 className="text-4xl md:text-5xl">Mi álbum de stickers</h1>
            <p className="mt-1 text-lg">
              Tenés {cuantos} de {ALBUM.length} stickers.
            </p>
            <p className="mt-1 flex items-center gap-2 text-lg">
              <CalendarCheck aria-hidden="true" className="size-5 shrink-0" />
              {diasPracticados === 1 ? 'Practicaste 1 día.' : `Practicaste ${diasPracticados} días.`}
            </p>
          </div>
        </div>

        {SECCIONES.map(({ titulo, logros }) => (
          <section key={titulo} aria-label={titulo} className="rounded-[1.75rem] marco-dorado p-4 md:p-6">
            <h2 className="mb-4 text-2xl">{titulo}</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {ALBUM.filter((s) => logros.includes(s.logro)).map((s) => {
                const ganado = tiene.has(s.id)
                return (
                  <li key={s.id} className="flex flex-col items-center gap-1 text-center">
                    <img
                      src={imagenDeSticker(s.id)}
                      alt=""
                      width={140}
                      height={140}
                      loading="lazy"
                      draggable={false}
                      className={ganado ? 'size-32 md:size-36' : 'size-32 opacity-25 brightness-0 md:size-36'}
                    />
                    {ganado ? (
                      <p className="flex items-center gap-1">
                        <span className="flex flex-col">
                          {s.en && (
                            <span lang="en" className="font-titulo text-lg leading-tight">
                              {s.en}
                            </span>
                          )}
                          <span className={s.en ? 'text-sm text-tinta-suave' : 'font-titulo text-lg leading-tight'}>{s.es}</span>
                        </span>
                        {s.en && (
                          <BotonAudio
                            size="icon-sm"
                            aria-label={`Escuchar: ${s.en}`}
                            className="shrink-0"
                            onEscuchar={(fin) => reproducir([clipIngles(s.en!)], { alTerminar: fin })}
                          >
                            <Volume2 aria-hidden="true" />
                          </BotonAudio>
                        )}
                      </p>
                    ) : (
                      <p className="text-sm text-tinta-suave">
                        <span className="sr-only">Todavía no lo tenés. </span>
                        {s.pista}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
