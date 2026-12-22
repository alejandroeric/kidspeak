import { ArrowLeft, BookOpen, Camera, Mic, Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { TEMAS } from '@/contenido'
import { BotonAudio } from '@/mision/BotonAudio'
import { armarMision } from '@/mision/mision'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { clipsExplicacion } from '@/voz/idiomas'
import { PARADAS } from './paradas'

// "¿Cómo funciona?": arriba, el mapa de la app para la alumna, con Katy que explica cada parada;
// abajo, desplegable, la explicación larga para el adulto.

type Props = {
  preferencias: Pick<Preferencias, 'voz' | 'velocidad' | 'bajoEstimulo'>
  onVolver: () => void
}

const pin = (nombre: string) => `${import.meta.env.BASE_URL}img/pines/${nombre}.webp`

/** Las estaciones de la Misión, tal como las arma la app (con cuento). */
const ESTACIONES = armarMision(TEMAS[0].id).estaciones.map((e) => ({ titulo: e.titulo, pin: e.tipo }))

/** Ícono redondo para las paradas que todavía no tienen pin ilustrado. */
function Medallon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-14 shrink-0 items-center justify-center rounded-full border-[3px] border-oro-luz bg-amarillo-claro text-tinta shadow-sticker md:size-20 [&_svg]:size-7 md:[&_svg]:size-9"
    >
      {children}
    </span>
  )
}

export function ComoFunciona({ preferencias, onVolver }: Props) {
  const { reproducir } = useVoz(preferencias)

  const imagenDe: Record<(typeof PARADAS)[number]['id'], ReactNode> = {
    'como-tarea': (
      <Medallon>
        <Camera />
      </Medallon>
    ),
    'como-mision': <img src={pin('explora')} alt="" className="size-14 shrink-0 object-contain md:size-20" />,
    'como-ayuda': <Katy emocion="pensando" tamano={80} decorativa className="size-14 shrink-0 md:size-20" />,
    'como-cuaderno': (
      <Medallon>
        <BookOpen />
      </Medallon>
    ),
    'como-suena-grabar': (
      <Medallon>
        <Mic />
      </Medallon>
    ),
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-6 md:px-8">
      <header>
        <Button variant="ghost" size="sm" onClick={onVolver}>
          <ArrowLeft aria-hidden="true" />
          Volver
        </Button>
      </header>

      <main className="flex flex-col gap-8 py-6">
        <div className="flex items-center gap-4">
          <Katy emocion="contenta" tamano={100} />
          <div>
            <h1 className="text-4xl md:text-5xl">¿Cómo funciona?</h1>
            <p className="mt-1 text-lg">Este es el camino. Tocá el parlante y te lo cuento.</p>
          </div>
        </div>

        {/* El mapa: un sendero de puntitos que baja por las paradas. */}
        <ol aria-label="El camino de English Adventure" className="relative flex flex-col gap-6">
          <span
            aria-hidden="true"
            className="absolute top-8 bottom-8 left-7 w-0 border-l-[5px] border-dotted border-oro-luz/60 md:top-10 md:bottom-10 md:left-10"
          />
          {PARADAS.map((p, i) => {
            return (
              <li key={p.id} className="relative flex items-start gap-3 md:gap-4">
                {imagenDe[p.id]}
                <div className="flex flex-1 flex-col gap-2 rounded-3xl border-[3px] border-tinta bg-superficie p-4 text-tinta shadow-sticker">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-xl md:text-2xl">
                      <span className="sr-only">Parada {i + 1}: </span>
                      {p.titulo}
                    </h2>
                    <BotonAudio
                      size="icon-sm"
                      aria-label={`Escuchar a Katy: ${p.titulo}`}
                      className="shrink-0"
                      onEscuchar={(fin) => reproducir(clipsExplicacion(p.id, p.texto), { alTerminar: fin })}
                    >
                      <Volume2 aria-hidden="true" />
                    </BotonAudio>
                  </div>
                  <p className="text-lg">{p.texto}</p>
                  {p.id === 'como-mision' && (
                    <ul aria-label="Las paradas de la Misión" className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {ESTACIONES.map((e) => (
                        <li key={e.pin} className="flex flex-col items-center gap-1 text-center text-sm leading-tight">
                          <img src={pin(e.pin)} alt="" className="size-14 object-contain" />
                          {e.titulo}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            )
          })}
        </ol>

        <ParaElAdulto />
      </main>
    </div>
  )
}

function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-xl">{titulo}</h3>
      {children}
    </section>
  )
}

/** La explicación larga, desplegable: la alumna no la necesita, pero la tiene a mano quien la acompaña. */
function ParaElAdulto() {
  return (
    <details className="rounded-3xl border-[3px] border-tinta bg-superficie p-4 text-tinta shadow-sticker">
      <summary className="min-h-12 cursor-pointer content-center font-titulo text-2xl">Para el adulto</summary>
      <div className="mt-4 flex max-w-prose flex-col gap-5 text-base leading-relaxed">
        <Apartado titulo="Cargar la tarea">
          <p>
            La alumna saca una foto o captura de su tarea, o pega el texto. La foto se achica en la compu antes de subirse. En el servidor, la IA
            reconoce el tema y el nivel, saca los nombres propios y arma la unidad completa: la explicación, los ejemplos, los ejercicios y el cuento.
            Antes de mostrarla, el código controla que cada ejercicio tenga respuesta y que ninguna pista la regale. La misma tarea no se vuelve a
            mandar a la IA, y hay un tope de cargas por día. Los temas cargados se revisan o se borran desde el Modo adulto.
          </p>
        </Apartado>
        <Apartado titulo="La Misión">
          <p>Seis estaciones, siempre en el mismo orden:</p>
          <ul className="ml-5 list-disc">
            <li>
              <strong>Explorá:</strong> la regla en partes cortas, con ejemplos que se escuchan normal o en modo Tortuga.
            </li>
            <li>
              <strong>Escuchá y mirá:</strong> más ejemplos con su audio.
            </li>
            <li>
              <strong>Practicá con ayuda:</strong> ejercicios de completar, ordenar y encontrar el error, con pistas y con Katy.
            </li>
            <li>
              <strong>Probá sola:</strong> ejercicios parecidos sin pistas ni ayuda. Lo que le cuesta va al cuaderno.
            </li>
            <li>
              <strong>Cuento:</strong> un cuento corto del tema para leer (tocando una palabra se ve qué significa) o escuchar, con 3 preguntas.
            </li>
            <li>
              <strong>Volvé a tu tarea:</strong> para hacer la tarea de verdad con lo que practicó.
            </li>
          </ul>
          <p>
            Si "Practicá con ayuda" le costó y el tema se apoya en otro, antes de "Probá sola" aparece una estación para repasar ese tema anterior.
          </p>
        </Apartado>
        <Apartado titulo="La ayuda de Katy">
          <p>
            En los ejercicios con ayuda, "¿No entendí?" pregunta qué parte no se entendió (la regla, las palabras, el ejemplo o cómo armar la oración)
            y Katy explica de otra forma, sin repetir la misma explicación seguida. El código mira qué tipo de error cometió para elegir por dónde
            empezar. Si se equivoca dos veces o se queda quieta un rato, Katy ofrece ayuda sola. Al final pregunta con caritas si le sirvió y recuerda
            qué tipo de explicación le funciona. Si se acaban las explicaciones preparadas, pide una nueva a la IA.
          </p>
        </Apartado>
        <Apartado titulo="Mi cuaderno de repaso">
          <p>
            Lo que le costó queda anotado con cajas de repaso: vuelve a 1, 3, 7, 14 y 30 días. Si lo resuelve bien de entrada, pasa a la caja
            siguiente; si no, vuelve a la primera. En el inicio aparece cuántas cosas tocan hoy. El Entrenamiento Rápido puede tener reloj (3, 5 o 10
            minutos) o no tenerlo; se elige en el Modo adulto.
          </p>
        </Apartado>
        <Apartado titulo="Practicá cómo suena">
          <p>
            Desde el inicio, practica en voz alta palabras y frases de cualquier tema (4 palabras y 2 frases por vez, distintas cada vez que entra),
            los sonidos difíciles para hispanohablantes de los temas que trabajó (por ejemplo, la th de this y that) y trabalenguas: 5 fijos y hasta 6
            de cada tema, que la IA escribe una sola vez, cuando lo practica acá por primera vez. Escucha el modelo en Tortuga, Normal o Conejo,
            recibe un consejo de Katy, se graba y compara el modelo con su voz. En Chrome, después de grabarse, cada palabra se pinta verde, amarillo
            o naranja suave (nunca rojo ni puntaje). Para eso la compu baja una vez el paquete de inglés con el botón "Bajar el inglés", y la voz se
            reconoce dentro de la compu, sin mandarla a ningún lado. Donde no se puede, la compu no corrige y compara ella. Siempre elige con una
            carita cómo le salió. Lo que le costó, o quedó en naranja, va al cuaderno de repaso. La grabación queda solo en la memoria del navegador y
            se borra al seguir.
          </p>
        </Apartado>
        <Apartado titulo="Lo que se puede ajustar en el Modo adulto">
          <p>
            En qué idioma habla Katy (inglés, castellano o los dos), la voz en inglés (Estados Unidos o Gran Bretaña), la velocidad, el modo de bajo
            estímulo (sin animaciones y sin audios que arranquen solos), la letra grande y el reloj del repaso.
          </p>
        </Apartado>
        <Apartado titulo="Lo que viene">
          <ul className="ml-5 list-disc">
            <li>
              <strong>Revisión final:</strong> accesibilidad (teclado, contraste, lector de pantalla), pruebas del recorrido completo y mejores avisos
              cuando falla internet o la IA.
            </li>
          </ul>
        </Apartado>
      </div>
    </details>
  )
}
