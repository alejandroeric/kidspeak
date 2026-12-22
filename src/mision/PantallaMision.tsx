import { Home, RotateCcw } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { MapaCamino } from '@/components/camino/MapaCamino'
import type { Estacion as EstacionMapa } from '@/components/camino/tipos'
import { Button } from '@/components/ui/button'
import type { EjercicioDeUnidad } from '@/contenido'
import type { Preferencias } from '@/perfil/perfil'
import type { EstacionConEjercicios, Intento } from '@/storage/repositorioIntentos'
import { Explora, Mira, VolveATuTarea } from './Estaciones'
import { ContextoBanco } from './contextoBanco'
import { EstacionCuento } from './Cuento'
import { useLogros } from '@/stickers/contextoLogros'
import { agregarRepasoSiHaceFalta, claveDeVuelta, conVuelta, esTemaPreparado, temaPorId, type Mision, type ResultadoEjercicio } from './mision'
import { anotarVuelta } from './progreso'
import { TarjetaEjercicio } from './TarjetaEjercicio'
import { useVoz } from './useVoz'
import { clipsTurnados, CONSIGNA_KATY } from '@/voz/catalogo'

type Props = {
  perfilId: string
  preferencias: Preferencias
  /** La Misión ya armada: de un tema preparado (armarMision) o de una unidad generada (armarMisionDeUnidad). */
  inicial: Mision
  /** Cada ejercicio terminado. Va con el ejercicio entero, para anotar en el cuaderno lo que le costó. */
  onIntento: (intento: Intento, ejercicio: EjercicioDeUnidad) => void
  /** Recibe el id del tema terminado. */
  onTerminar: (tema: string) => void
  onSalir: () => void
  /** El tema ya se terminó alguna vez: el mapa se abre libre, para ir directo a cualquier estación. */
  terminada?: boolean
}

// Una Misión: el camino arriba y, abajo, la estación actual como una hoja con una sola tarea.
export function PantallaMision({ perfilId, preferencias, inicial, onIntento, onTerminar, onSalir, terminada = false }: Props) {
  const [mision, setMision] = useState<Mision>(inicial)
  // Libre: todas las estaciones se pueden abrir y "Seguir" pasa a la siguiente. Solo en un tema ya terminado.
  const logros = useLogros()
  const [libre, setLibre] = useState(terminada)
  const [actual, setActual] = useState(0)
  const [viendo, setViendo] = useState(0)
  const [ejercicio, setEjercicio] = useState(0)
  const [resultados, setResultados] = useState<ResultadoEjercicio[]>([])
  const { decir, reproducir, parar } = useVoz(preferencias)
  const hoja = useRef<HTMLDivElement>(null)
  const tarjeta = useRef<HTMLDivElement>(null)
  const anterior = useRef({ viendo, ejercicio })
  /** En un tema terminado: las estaciones con ejercicios (o el cuento) que ya abrió con lo de esta vuelta. */
  const abiertas = useRef(new Set<string>())

  const estacion = mision.estaciones[viendo]
  /** Una frase de Katy (cada vez otra versión, si tiene varias), en el idioma elegido en el perfil. Por defecto la dice sola. */
  const hablar = (id: string, auto = true) => reproducir(clipsTurnados(id, preferencias.idiomaKaty), { auto })

  // Al llegar a una estación Katy la presenta; en los ejercicios siguientes dice la consigna.
  const presentar = useEffectEvent(() => {
    const e = estacion.ejercicios[ejercicio]
    hablar(ejercicio === 0 || !e ? `estacion-${estacion.tipo}` : CONSIGNA_KATY[e.tipo])
  })
  useEffect(() => presentar(), [viendo, ejercicio])

  // Al cambiar de estación o de ejercicio, el foco va a la hoja nueva (teclado y lector de pantalla) y la
  // pantalla se queda en el trabajo: en la hoja si cambió de estación, en la consigna si cambió de ejercicio.
  useEffect(() => {
    const antes = anterior.current
    anterior.current = { viendo, ejercicio }
    hoja.current?.focus({ preventScroll: true })
    if (antes.viendo !== viendo) hoja.current?.scrollIntoView?.({ block: 'start' })
    else if (antes.ejercicio !== ejercicio) tarjeta.current?.scrollIntoView?.({ block: 'start' })
    else window.scrollTo?.({ top: 0 })
  }, [viendo, ejercicio])

  function avanzar(conMision = mision) {
    if (libre) return irA(Math.min(viendo + 1, conMision.estaciones.length - 1))
    const siguiente = Math.min(actual + 1, conMision.estaciones.length - 1)
    setActual(siguiente)
    setViendo(siguiente)
    setEjercicio(0)
  }

  function alTerminarEjercicio(resultado: ResultadoEjercicio, intentos: number) {
    const e = estacion.ejercicios[ejercicio]
    onIntento(
      {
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
      },
      e,
    )
    const deEstaEstacion = [...resultados, resultado]
    if (ejercicio < estacion.ejercicios.length - 1) {
      setResultados(deEstaEstacion)
      setEjercicio(ejercicio + 1)
      return
    }
    // Probá sola entera a la primera y sin pistas: tema dominado.
    if (estacion.tipo === 'proba' && deEstaEstacion.every((r) => r.aciertoPrimerIntento && r.pistasUsadas === 0)) logros.lograr('tema-dominado')
    // Fin de la estación. Si "Practicá con ayuda" costó, se suma un repaso del tema anterior (no al repasar un tema terminado).
    const nueva = estacion.tipo === 'practica' && !libre ? agregarRepasoSiHaceFalta(mision, deEstaEstacion) : mision
    setMision(nueva)
    setResultados([])
    avanzar(nueva)
  }

  function irA(i: number) {
    // Al repasar un tema terminado, volver a una estación trae otra vuelta: otros ejercicios (u otro orden) y otras preguntas.
    const { id, tipo, ejercicios } = mision.estaciones[i]
    if (libre && (ejercicios.length || tipo === 'cuento')) {
      if (abiertas.current.has(id)) {
        setMision(conVuelta(mision, anotarVuelta(perfilId, claveDeVuelta(mision))))
        abiertas.current.clear()
      }
      abiertas.current.add(id)
    }
    setViendo(i)
    setEjercicio(0)
    setResultados([])
  }

  /** Deja el mapa como la primera vez: desde Explorá, de a una estación. */
  function empezarDeNuevo() {
    setLibre(false)
    setMision(inicial)
    setActual(0)
    irA(0)
  }

  // Desde el mapa se puede volver a leer Explorá o Mirá; el resto lleva a la estación actual.
  // En un tema terminado, cualquier estación.
  function elegir(id: string) {
    const i = mision.estaciones.findIndex((e) => e.id === id)
    if (libre) return irA(i)
    const tipo = mision.estaciones[i]?.tipo
    setViendo(i < actual && (tipo === 'explora' || tipo === 'mira') ? i : actual)
  }

  // Si está releyendo una estación ya hecha, "Seguir" la devuelve adonde estaba.
  const seguir = () => (viendo < actual && !libre ? setViendo(actual) : avanzar())

  const estacionesMapa: EstacionMapa[] = mision.estaciones.map((e, i) => ({
    id: e.id,
    titulo: e.titulo,
    pin: e.tipo,
    estado: libre ? (i === viendo ? 'actual' : 'hecha') : i < actual ? 'hecha' : i === actual ? 'actual' : 'bloqueada',
  }))
  const practicados = mision.estaciones.reduce((n, e) => n + e.ejercicios.length, 0)

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-4 md:px-8 md:py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl md:text-2xl">
          Misión: <span lang="en">{mision.tema.titulo}</span>
        </h1>
        <Button variant="ghost" size="sm" onClick={onSalir}>
          <Home aria-hidden="true" />
          Volver al inicio
        </Button>
      </header>

      <div className="mt-2">
        <MapaCamino estaciones={estacionesMapa} titulo={`Camino de la Misión ${mision.tema.titulo}`} onElegir={elegir} />
      </div>
      {libre && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-crema/85">Ya terminaste este tema: tocá la estación que quieras repasar.</p>
          <Button variant="outline" size="sm" onClick={empezarDeNuevo}>
            <RotateCcw aria-hidden="true" />
            Empezar de nuevo
          </Button>
        </div>
      )}

      {/* La hoja de la estación: su ilustración arriba y el trabajo abajo, sobre papel claro. */}
      <div ref={hoja} tabIndex={-1} className="mt-2 scroll-mt-2 overflow-hidden rounded-[1.75rem] marco-dorado outline-none">
        <img
          src={`${import.meta.env.BASE_URL}img/estaciones/${estacion.tipo}.webp`}
          alt=""
          width={1200}
          height={500}
          className="block h-auto w-full"
        />
        <div className="p-4 md:p-8">
          {estacion.tipo === 'explora' && <Explora tema={mision.tema} decir={decir} reproducir={reproducir} onSeguir={seguir} />}
          {estacion.tipo === 'mira' && <Mira tema={mision.tema} decir={decir} onSeguir={seguir} />}
          {(estacion.tipo === 'practica' || estacion.tipo === 'proba' || estacion.tipo === 'repaso') && (
            <>
              {estacion.tipo === 'repaso' && (
                <p className="mb-4 rounded-2xl bg-amarillo-claro p-3 text-lg">
                  Antes de probar sola, repasemos un poquito{' '}
                  <span lang="en">{esTemaPreparado(estacion.tema) ? temaPorId(estacion.tema).titulo : mision.tema.titulo}</span>. Te va a ayudar.
                </p>
              )}
              <ContextoBanco.Provider value={mision.banco}>
                <div ref={tarjeta} className="scroll-mt-4">
                  <TarjetaEjercicio
                    key={`${estacion.id}-${ejercicio}-${estacion.ejercicios[ejercicio].id}`}
                    ejercicio={estacion.ejercicios[ejercicio]}
                    conAyuda={estacion.tipo !== 'proba'}
                    numero={ejercicio + 1}
                    total={estacion.ejercicios.length}
                    decir={decir}
                    reproducir={reproducir}
                    idiomaKaty={preferencias.idiomaKaty}
                    onTerminado={alTerminarEjercicio}
                  />
                </div>
              </ContextoBanco.Provider>
            </>
          )}
          {estacion.tipo === 'cuento' && mision.cuento && (
            <EstacionCuento
              key={JSON.stringify(mision.cuento.preguntas[0])}
              cuento={mision.cuento}
              acento={preferencias.voz}
              idiomaKaty={preferencias.idiomaKaty}
              reproducir={reproducir}
              pararVoz={parar}
              onSeguir={() => {
                logros.practicar()
                logros.lograr('cuento')
                seguir()
              }}
            />
          )}
          {estacion.tipo === 'tarea' && <VolveATuTarea tema={mision.tema} practicados={practicados} onTerminar={() => onTerminar(mision.tema.id)} />}
        </div>
      </div>
    </main>
  )
}
