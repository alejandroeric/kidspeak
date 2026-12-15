import { Check, Home } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { MapaCamino } from '@/components/camino/MapaCamino'
import type { Estacion as EstacionMapa } from '@/components/camino/tipos'
import { Button } from '@/components/ui/button'
import type { IdTema } from '@/contenido'
import { cn } from '@/lib/utils'
import type { Preferencias } from '@/perfil/perfil'
import type { EstacionConEjercicios, Intento } from '@/storage/repositorioIntentos'
import { Explora, Mira, VolveATuTarea } from './Estaciones'
import { agregarRepasoSiHaceFalta, armarMision, temaPorId, type Mision, type ResultadoEjercicio } from './mision'
import { TarjetaEjercicio } from './TarjetaEjercicio'
import { useVoz } from './useVoz'
import { clipsDeKaty } from '@/voz/catalogo'

const CONSIGNA_KATY = { completar: 'consigna-completar', ordenar: 'consigna-ordenar', 'encontrar-error': 'consigna-error' } as const

type Props = {
  perfilId: string
  preferencias: Preferencias
  tema: IdTema
  onIntento: (intento: Intento) => void
  onTerminar: (tema: IdTema) => void
  onSalir: () => void
}

// Una Misión: el camino arriba y, abajo, la estación actual como una hoja con una sola tarea.
export function PantallaMision({ perfilId, preferencias, tema, onIntento, onTerminar, onSalir }: Props) {
  const [mision, setMision] = useState<Mision>(() => armarMision(tema))
  const [actual, setActual] = useState(0)
  const [viendo, setViendo] = useState(0)
  const [ejercicio, setEjercicio] = useState(0)
  const [resultados, setResultados] = useState<ResultadoEjercicio[]>([])
  const { decir, reproducir } = useVoz(preferencias)
  const hoja = useRef<HTMLDivElement>(null)

  const estacion = mision.estaciones[viendo]
  /** Una frase fija de Katy, en el idioma elegido en el perfil. Por defecto la dice sola. */
  const hablar = (id: string, auto = true) => reproducir(clipsDeKaty(id, preferencias.idiomaKaty), { auto })

  // Al llegar a una estación Katy la presenta; en los ejercicios siguientes dice la consigna.
  const presentar = useEffectEvent(() => {
    const e = estacion.ejercicios[ejercicio]
    hablar(ejercicio === 0 || !e ? `estacion-${estacion.tipo}` : CONSIGNA_KATY[e.tipo])
  })
  useEffect(() => presentar(), [viendo, ejercicio])

  // Al cambiar de estación o de ejercicio, el foco va a la hoja nueva (teclado y lector de pantalla).
  useEffect(() => {
    hoja.current?.focus({ preventScroll: true })
    window.scrollTo?.({ top: 0 })
  }, [viendo, ejercicio])

  function avanzar(conMision = mision) {
    const siguiente = Math.min(actual + 1, conMision.estaciones.length - 1)
    setActual(siguiente)
    setViendo(siguiente)
    setEjercicio(0)
  }

  function alTerminarEjercicio(resultado: ResultadoEjercicio, intentos: number) {
    const e = estacion.ejercicios[ejercicio]
    onIntento({
      id: crypto.randomUUID(),
      perfilId,
      ejercicioId: e.id,
      tema: e.tema,
      estacion: estacion.tipo as EstacionConEjercicios,
      aciertoPrimerIntento: resultado.aciertoPrimerIntento,
      intentos,
      pistasUsadas: resultado.pistasUsadas,
      resuelto: resultado.resuelto,
      creadoEn: new Date().toISOString(),
    })
    const deEstaEstacion = [...resultados, resultado]
    if (ejercicio < estacion.ejercicios.length - 1) {
      setResultados(deEstaEstacion)
      setEjercicio(ejercicio + 1)
      return
    }
    // Fin de la estación. Si "Practicá con ayuda" costó, se suma un repaso del tema anterior.
    const nueva = estacion.tipo === 'practica' ? agregarRepasoSiHaceFalta(mision, deEstaEstacion) : mision
    setMision(nueva)
    setResultados([])
    avanzar(nueva)
  }

  // Desde el mapa se puede volver a leer Explorá o Mirá; el resto lleva a la estación actual.
  function elegir(id: string) {
    const i = mision.estaciones.findIndex((e) => e.id === id)
    const tipo = mision.estaciones[i]?.tipo
    setViendo(i < actual && (tipo === 'explora' || tipo === 'mira') ? i : actual)
  }

  // Si está releyendo una estación ya hecha, "Seguir" la devuelve adonde estaba.
  const seguir = () => (viendo < actual ? setViendo(actual) : avanzar())

  const estacionesMapa: EstacionMapa[] = mision.estaciones.map((e, i) => ({
    id: e.id,
    titulo: e.titulo,
    estado: i < actual ? 'hecha' : i === actual ? 'actual' : 'bloqueada',
  }))
  const practicados = mision.estaciones.reduce((n, e) => n + e.ejercicios.length, 0)

  return (
    <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-4 md:px-8 md:py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl md:text-2xl">
          Misión: <span lang="en">{mision.tema.titulo}</span>
        </h1>
        <Button variant="ghost" size="sm" onClick={onSalir}>
          <Home aria-hidden="true" />
          Volver al inicio
        </Button>
      </header>

      {/* Notebook: el camino completo. Celular: una tira compacta, para que la hoja quede a la vista. */}
      <div className="mt-2 hidden md:block">
        <MapaCamino estaciones={estacionesMapa} titulo={`Camino de la Misión ${mision.tema.titulo}`} onElegir={elegir} />
      </div>
      <nav aria-label={`Camino de la Misión ${mision.tema.titulo}`} className="mt-3 md:hidden">
        <ol className="flex items-center gap-1.5">
          {estacionesMapa.map((e, i) => (
            <li key={e.id} className="flex flex-1 items-center gap-1.5">
              <span
                aria-label={`Estación ${i + 1}: ${e.titulo}, ${e.estado === 'hecha' ? 'hecha' : e.estado === 'actual' ? 'te toca ahora' : 'todavía bloqueada'}`}
                aria-current={e.estado === 'actual' ? 'step' : undefined}
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full border-2 font-titulo text-sm',
                  e.estado === 'hecha' && 'border-tinta bg-turquesa text-white',
                  e.estado === 'actual' && 'size-10 border-tinta bg-amarillo text-tinta',
                  e.estado === 'bloqueada' && 'border-dashed border-bloqueado text-bloqueado',
                )}
              >
                {e.estado === 'hecha' ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : <span aria-hidden="true">{i + 1}</span>}
              </span>
              {i < estacionesMapa.length - 1 && <span aria-hidden="true" className="h-0.5 flex-1 border-t-2 border-dotted border-indigo" />}
            </li>
          ))}
        </ol>
        <p className="mt-2 font-titulo text-base">
          Estación {viendo + 1} de {mision.estaciones.length}: {estacion.titulo}
        </p>
      </nav>

      <div ref={hoja} tabIndex={-1} className="mt-4 rounded-3xl border-2 border-linea bg-papel p-4 outline-none md:mt-6 md:p-8">
        {estacion.tipo === 'explora' && <Explora tema={mision.tema} decir={decir} reproducir={reproducir} onSeguir={seguir} />}
        {estacion.tipo === 'mira' && <Mira tema={mision.tema} decir={decir} onSeguir={seguir} />}
        {(estacion.tipo === 'practica' || estacion.tipo === 'proba' || estacion.tipo === 'repaso') && (
          <>
            {estacion.tipo === 'repaso' && (
              <p className="mb-4 rounded-2xl bg-amarillo-claro p-3 text-lg">
                Antes de probar sola, repasemos un poquito <span lang="en">{temaPorId(estacion.tema).titulo}</span>. Te va a ayudar.
              </p>
            )}
            <TarjetaEjercicio
              key={`${estacion.id}-${ejercicio}`}
              ejercicio={estacion.ejercicios[ejercicio]}
              conAyuda={estacion.tipo !== 'proba'}
              numero={ejercicio + 1}
              total={estacion.ejercicios.length}
              decir={decir}
              reproducir={reproducir}
              idiomaKaty={preferencias.idiomaKaty}
              onTerminado={alTerminarEjercicio}
            />
          </>
        )}
        {estacion.tipo === 'tarea' && <VolveATuTarea tema={mision.tema} practicados={practicados} onTerminar={() => onTerminar(tema)} />}
      </div>
    </div>
  )
}
