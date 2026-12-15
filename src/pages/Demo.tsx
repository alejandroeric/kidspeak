import { Lightbulb } from 'lucide-react'
import { useState } from 'react'
import { MapaCamino } from '@/components/camino/MapaCamino'
import type { Estacion } from '@/components/camino/tipos'
import { Katy } from '@/components/katy/Katy'
import { EMOCIONES, USO_EMOCION, type Emocion } from '@/components/katy/emociones'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

// Página de demo de la Etapa 1: Katy, el camino y el tema. No es una pantalla de la app.

const MISION: Estacion[] = [
  { id: 'explora', titulo: 'Explorá', estado: 'hecha', pin: 'explora' },
  { id: 'escucha', titulo: 'Mirá y escuchá', estado: 'hecha', pin: 'mira' },
  { id: 'ayuda', titulo: 'Practicá con ayuda', estado: 'actual', pin: 'practica' },
  { id: 'sola', titulo: 'Probá sola', estado: 'bloqueada', pin: 'proba' },
  { id: 'tarea', titulo: 'Volvé a tu tarea', estado: 'bloqueada', pin: 'tarea' },
]

const PALETA = [
  ['Papel', 'bg-papel', 'Fondo'],
  ['Superficie', 'bg-superficie', 'Tarjetas'],
  ['Tinta', 'bg-tinta', 'Texto'],
  ['Violeta', 'bg-violeta', 'Acción principal'],
  ['Índigo', 'bg-indigo', 'Camino y títulos'],
  ['Turquesa', 'bg-turquesa', 'Lo logré'],
  ['Amarillo', 'bg-amarillo', 'Estación actual y pistas'],
  ['Naranja suave', 'bg-naranja-suave', 'Pronunciación "casi"'],
] as const

export function Demo() {
  const [emocion, setEmocion] = useState<Emocion>('contenta')
  const [elegida, setElegida] = useState<string | null>(null)

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-8 md:px-8 md:py-12">
      <header className="flex flex-col gap-2">
        <p className="font-titulo text-sm tracking-wide text-tinta-suave uppercase">Demo · Etapa 1</p>
        <h1 className="text-4xl md:text-5xl">English Adventure</h1>
        <p className="max-w-[65ch] text-tinta-suave">
          Katy provisoria, el mapa de camino y el tema "Cuaderno de aventuras".
        </p>
      </header>

      {/* Katy y sus emociones */}
      <section aria-labelledby="titulo-katy" className="grid items-center gap-6 md:grid-cols-[auto_1fr] md:gap-10">
        <div className="mx-auto grid size-56 place-items-center rounded-full border-2 border-linea bg-superficie md:size-64">
          <Katy emocion={emocion} tamano={200} />
        </div>
        <div className="flex flex-col gap-4">
          <h2 id="titulo-katy" className="text-2xl">
            Katy está {emocion}
          </h2>
          <p className="max-w-[60ch]" aria-live="polite">
            {USO_EMOCION[emocion]}
          </p>
          <div role="radiogroup" aria-label="Emoción de Katy" className="flex flex-wrap gap-3">
            {EMOCIONES.map((e) => (
              <Button
                key={e}
                role="radio"
                aria-checked={emocion === e}
                variant={emocion === e ? 'default' : 'outline'}
                size="sm"
                onClick={() => setEmocion(e)}
                className="capitalize"
              >
                {e}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {/* Mapa de camino: el protagonista */}
      <section aria-labelledby="titulo-mision" className="flex flex-col gap-4">
        <h2 id="titulo-mision" className="text-2xl">
          Misión: Verb To Be
        </h2>
        <div className="rounded-2xl border-2 border-linea bg-superficie px-2 py-6 md:px-6">
          <MapaCamino titulo="Camino de la Misión Verb To Be" estaciones={MISION} onElegir={setElegida} />
        </div>
        <p className="text-tinta-suave" aria-live="polite">
          {elegida ? `Elegiste la estación "${MISION.find((s) => s.id === elegida)?.titulo}".` : 'Tocá una estación hecha o la actual.'}
        </p>
      </section>

      {/* Pista amarilla */}
      <section aria-labelledby="titulo-pista" className="flex flex-col gap-4">
        <h2 id="titulo-pista" className="text-2xl">
          Así se ve una pista
        </h2>
        <div role="status" className="flex max-w-xl gap-4 rounded-xl border-2 border-amarillo-borde bg-amarillo-claro p-4">
          <Lightbulb aria-hidden="true" className="mt-1 size-6 shrink-0 text-tinta" />
          <div className="flex flex-col gap-1">
            <p className="font-titulo font-semibold">¡Casi! Mirá quién hace la acción.</p>
            <p>
              Con <strong>she</strong> usamos <strong>is</strong>: <span lang="en">She is my sister.</span> Probá de nuevo.
            </p>
          </div>
        </div>
      </section>

      {/* Botones */}
      <section aria-labelledby="titulo-botones" className="flex flex-col gap-4">
        <h2 id="titulo-botones" className="text-2xl">
          Botones
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Button>Comprobar</Button>
          <Button variant="outline">Escuchar de nuevo</Button>
          <Button variant="secondary">Siguiente estación</Button>
          <Button disabled>Comprobar</Button>
        </div>
        <p className="text-sm text-tinta-suave">Probá con Tab para ver el foco y apretá para ver cómo se hunden.</p>
      </section>

      {/* Tema */}
      <section aria-labelledby="titulo-tema" className="grid gap-6 md:grid-cols-2">
        <h2 id="titulo-tema" className="sr-only">
          Tema
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Colores</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-2 gap-3">
              {PALETA.map(([nombre, clase, uso]) => (
                <li key={nombre} className="flex items-center gap-3">
                  <span aria-hidden="true" className={cn('size-10 shrink-0 rounded-lg border-2 border-tinta', clase)} />
                  <span className="flex flex-col leading-tight">
                    <span className="font-semibold">{nombre}</span>
                    <span className="text-sm text-tinta-suave">{uso}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Tipografías</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="font-titulo text-3xl text-indigo">Fredoka para títulos</p>
            <p>
              Nunito para explicar y contar cuentos. <span lang="en">Tom has got a red bike and he can ride it very fast.</span>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
