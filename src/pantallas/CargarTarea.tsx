import { Camera, Gauge, Home, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { ElegirNivel } from '@/components/ElegirNivel'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import { Hoja } from '@/components/ui/hoja'
import type { IdTema } from '@/contenido'
import { esTemaPreparado, temaAnteriorPreparado, temaPorId } from '@/mision/mision'
import { NIVELES, type Nivel } from '@/perfil/perfil'
import { comprimirFoto } from '@/unidades/comprimir'
import type { Carga, RespuestaArmar } from '@/unidades/servicio'

/** Hasta 4 fotos por carga (lo mismo que acepta el servidor). */
const MAX_FOTOS = 4

export type UnidadLista = Extract<RespuestaArmar, { estado: 'lista' }>

type Props = {
  perfilId: string
  /** Nivel de lectura del perfil, para avisar si la tarea es más difícil. */
  nivelLectura: Nivel
  armar: (carga: Carga, alTerminarLaTeoria?: () => void) => Promise<RespuestaArmar>
  onLista: (unidad: UnidadLista) => void
  onElegirPreparado: (tema: IdTema) => void
  onVolver: () => void
  /** Se puede cambiar en los tests (jsdom no tiene canvas). */
  comprimir?: (archivo: Blob) => Promise<string>
}

type Foto = { id: string; url: string; base64: string }
type Paso =
  | { tipo: 'cargando' }
  | { tipo: 'leyendo'; teoriaLista: boolean }
  | { tipo: 'aviso-nivel'; unidad: UnidadLista; anterior: IdTema }
  | { tipo: 'problema'; respuesta: Exclude<RespuestaArmar, { estado: 'lista' }> }

const tituloDe = (u: UnidadLista) => u.unidad?.tema.titulo ?? (esTemaPreparado(u.tema) ? temaPorId(u.tema).titulo : u.tema)

// "Cargar mi tarea": fotos, capturas o texto pegado. El servidor lee la tarea y arma la Misión.
export function CargarTarea({ perfilId, nivelLectura, armar, onLista, onElegirPreparado, onVolver, comprimir = comprimirFoto }: Props) {
  const [fotos, setFotos] = useState<Foto[]>([])
  const [texto, setTexto] = useState('')
  // null: "Como viene la tarea" (el nivel del tema).
  const [nivel, setNivel] = useState<Nivel | null>(null)
  const [aviso, setAviso] = useState('')
  const [paso, setPaso] = useState<Paso>({ tipo: 'cargando' })
  const selector = useRef<HTMLInputElement>(null)

  async function sumarFotos(archivos: FileList | null) {
    setAviso('')
    const lista = [...(archivos ?? [])].slice(0, MAX_FOTOS - fotos.length)
    for (const archivo of lista) {
      try {
        const base64 = await comprimir(archivo)
        setFotos((f) => [...f, { id: crypto.randomUUID(), url: `data:image/jpeg;base64,${base64}`, base64 }])
      } catch {
        setAviso('No pude abrir esa foto. Probá con otra, o sacale una captura de pantalla.')
      }
    }
    if ((archivos?.length ?? 0) + fotos.length > MAX_FOTOS) setAviso(`Entran hasta ${MAX_FOTOS} fotos por vez.`)
    if (selector.current) selector.current.value = ''
  }

  async function leer() {
    setPaso({ tipo: 'leyendo', teoriaLista: false })
    const r = await armar({ perfilId, imagenesBase64: fotos.map((f) => f.base64), texto: texto.trim(), ...(nivel && { nivel }) }, () =>
      setPaso({ tipo: 'leyendo', teoriaLista: true }),
    )
    if (r.estado !== 'lista') return setPaso({ tipo: 'problema', respuesta: r })
    // Si la tarea es de un nivel más alto que el de lectura del perfil, Katy avisa y ella elige.
    // Si el adulto ya eligió el nivel a propósito, no hace falta avisar.
    const anterior = temaAnteriorPreparado(r.tema)
    if (!nivel && NIVELES.indexOf(r.nivel) > NIVELES.indexOf(nivelLectura) && anterior) return setPaso({ tipo: 'aviso-nivel', unidad: r, anterior })
    onLista(r)
  }

  const hayAlgo = fotos.length > 0 || texto.trim().length > 0

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={onVolver}>
          <Home aria-hidden="true" />
          Volver al inicio
        </Button>
      </header>

      {paso.tipo !== 'cargando' && <h1 className="sr-only">Cargá tu tarea</h1>}

      {paso.tipo === 'leyendo' && (
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Katy emocion="pensando" tamano={160} />
          <p className="font-titulo text-2xl">{paso.teoriaLista ? 'Ya leí tu tarea y armé la explicación' : 'Estoy leyendo tu tarea…'}</p>
          <p className="text-crema/85">
            {paso.teoriaLista
              ? 'Ahora preparo los ejercicios y el cuento. Falta otro ratito.'
              : 'Después armo la explicación, los ejercicios y el cuento. Tarda unos minutos.'}
          </p>
        </div>
      )}

      {paso.tipo === 'aviso-nivel' && (
        <Hoja id="h-aviso" titulo="Es un poquito más difícil" dibujo={<Katy emocion="pensando" tamano={56} decorativa />}>
          <p className="text-lg">
            Tu tarea es de <span lang="en">{tituloDe(paso.unidad)}</span>, que es de un nivel más alto que el que venís practicando. Si querés,
            empezamos por <span lang="en">{temaPorId(paso.anterior).titulo}</span> para entrar en calor.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={() => onLista(paso.unidad)}>Ir a mi tarea</Button>
            <Button variant="outline" onClick={() => onElegirPreparado(paso.anterior)}>
              Empezar por <span lang="en">{temaPorId(paso.anterior).titulo}</span>
            </Button>
          </div>
        </Hoja>
      )}

      {paso.tipo === 'problema' && (
        <Problema
          respuesta={paso.respuesta}
          onReintentar={() => setPaso({ tipo: 'cargando' })}
          onElegirPreparado={onElegirPreparado}
          onVolver={onVolver}
        />
      )}

      {paso.tipo === 'cargando' && (
        <>
          <div className="flex items-center gap-4">
            <Katy emocion="contenta" tamano={96} decorativa className="shrink-0" />
            <div>
              <h1 className="text-3xl md:text-4xl">Cargá tu tarea</h1>
              <p className="mt-1 text-crema/85">Sacale una foto, subí una captura o pegá el texto. Yo veo de qué se trata y armamos tu Misión.</p>
            </div>
          </div>

          <Hoja id="h-fotos" titulo="Fotos o capturas" dibujo={<Camera aria-hidden className="size-8 text-bosque" />}>
            <input
              ref={selector}
              id="fotos"
              type="file"
              accept="image/*"
              multiple
              // Oculta del todo: se abre con el botón "Sacar o elegir una foto" (así no hay dos lugares para lo mismo con teclado).
              className="hidden"
              onChange={(e) => void sumarFotos(e.target.files)}
              disabled={fotos.length >= MAX_FOTOS}
            />
            {fotos.length > 0 && (
              <ul className="mb-4 flex flex-wrap gap-3" aria-label="Fotos cargadas">
                {fotos.map((f, i) => (
                  <li key={f.id} className="relative">
                    <img src={f.url} alt={`Foto ${i + 1}`} className="size-24 rounded-2xl border-2 border-linea object-cover" />
                    <button
                      type="button"
                      onClick={() => setFotos((lista) => lista.filter((x) => x.id !== f.id))}
                      className="absolute -top-2 -right-2 grid size-9 place-items-center rounded-full border-2 border-superficie bg-bosque text-crema"
                      aria-label={`Sacar la foto ${i + 1}`}
                    >
                      <X aria-hidden className="size-5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button variant="outline" onClick={() => selector.current?.click()} disabled={fotos.length >= MAX_FOTOS}>
              <Camera aria-hidden />
              {fotos.length ? 'Sumar otra foto' : 'Sacar o elegir una foto'}
            </Button>
            <p className="mt-2 text-sm text-tinta-suave">Hasta {MAX_FOTOS} fotos. No se guardan: solo se usan para leer la tarea.</p>
            {aviso && (
              <p role="alert" className="mt-3 rounded-xl bg-amarillo-claro px-3 py-2">
                {aviso}
              </p>
            )}
          </Hoja>

          <Hoja id="h-texto" titulo="O pegá el texto" dibujo={<Katy emocion="contenta" tamano={56} decorativa />}>
            <label htmlFor="texto-tarea" className="sr-only">
              Texto de la tarea
            </label>
            <textarea
              id="texto-tarea"
              value={texto}
              maxLength={6000}
              onChange={(e) => setTexto(e.target.value)}
              rows={5}
              placeholder="Por ejemplo: Complete with there is or there are…"
              className="w-full rounded-lg border-2 border-tinta-suave bg-superficie p-3 text-base"
            />
          </Hoja>

          <Hoja id="h-nivel" titulo="Nivel de los ejercicios" dibujo={<Gauge aria-hidden className="size-8 text-bosque" />}>
            <fieldset>
              <legend className="sr-only">Nivel de los ejercicios</legend>
              <ElegirNivel nombre="nivel-carga" valor={nivel} onCambiar={setNivel} comoViene />
            </fieldset>
            <p className="mt-2 text-sm text-tinta-suave">
              {nivel ? 'La Misión se arma con este nivel, sea cual sea el de la tarea.' : 'Uso el nivel normal del tema de la tarea.'}
            </p>
          </Hoja>

          <div>
            <Button size="lg" onClick={() => void leer()} disabled={!hayAlgo}>
              Armar mi Misión
            </Button>
            {!hayAlgo && <p className="mt-2 text-crema/85">Primero cargá una foto o pegá el texto.</p>}
          </div>
        </>
      )}
    </main>
  )
}

const MENSAJES: Record<Exclude<RespuestaArmar, { estado: 'lista' }>['estado'], { titulo: string; texto: string }> = {
  tope: { titulo: 'Por hoy ya leí muchas tareas', texto: 'Mañana cargamos más. Mientras tanto, podés practicar uno de los temas de siempre.' },
  'tema-desconocido': { titulo: 'No encontré una tarea de inglés', texto: 'Probá con una foto más clara, o pegá el texto de la tarea.' },
  'sin-unidad': { titulo: 'No pude armar bien esta Misión', texto: 'Prefiero no mostrarte algo que no esté bien. Probá de nuevo más tarde.' },
  'sin-conexion': { titulo: 'Necesito internet para leer tu tarea', texto: 'Cuando vuelva la conexión, probamos otra vez.' },
  tardo: { titulo: 'Está tardando mucho', texto: 'La conexión anda lenta o estoy con mucho trabajo. Probá otra vez en un ratito.' },
  error: { titulo: 'Algo salió mal', texto: 'No es tu culpa. Probá de nuevo en un rato.' },
}

/** La alumna no puede arreglarlo: que le avise a un adulto. */
const SIN_SALDO = {
  titulo: 'Hoy no puedo leer tareas',
  texto: 'No es tu culpa. Pedile a un adulto que entre al Modo adulto: ahí dice cómo arreglarlo. Mientras tanto, podés practicar tus temas.',
}

function Problema({
  respuesta,
  onReintentar,
  onElegirPreparado,
  onVolver,
}: {
  respuesta: Exclude<RespuestaArmar, { estado: 'lista' }>
  onReintentar: () => void
  onElegirPreparado: (tema: IdTema) => void
  onVolver: () => void
}) {
  const { titulo, texto } = respuesta.estado === 'error' && respuesta.motivo === 'sin-saldo' ? SIN_SALDO : MENSAJES[respuesta.estado]
  const preparado =
    respuesta.estado === 'sin-unidad' && respuesta.temaPreparado && esTemaPreparado(respuesta.temaPreparado) ? respuesta.temaPreparado : undefined
  return (
    <Hoja id="h-problema" titulo={titulo} dibujo={<Katy emocion="confundida" tamano={56} decorativa />}>
      <p role="alert" className="text-lg">
        {texto}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {preparado ? (
          <Button onClick={() => onElegirPreparado(preparado)}>
            Practicar <span lang="en">{temaPorId(preparado).titulo}</span>
          </Button>
        ) : (
          respuesta.estado !== 'tope' && <Button onClick={onReintentar}>Probar otra vez</Button>
        )}
        <Button variant="outline" onClick={onVolver}>
          Volver al inicio
        </Button>
      </div>
    </Hoja>
  )
}
