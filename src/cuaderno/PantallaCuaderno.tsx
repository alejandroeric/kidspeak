import { Home } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Katy } from '@/components/katy/Katy'
import { Button } from '@/components/ui/button'
import type { EjercicioDeUnidad } from '@/contenido'
import { ContextoBanco } from '@/mision/contextoBanco'
import type { Banco, ResultadoEjercicio } from '@/mision/mision'
import { TarjetaEjercicio } from '@/mision/TarjetaEjercicio'
import { useVoz } from '@/mision/useVoz'
import type { Preferencias } from '@/perfil/perfil'
import { clipsDeFestejo, clipsTurnados, CONSIGNA_KATY } from '@/voz/catalogo'
import { DecirFrase } from '@/pronunciacion/DecirFrase'
import { practicaDelCuaderno } from '@/pronunciacion/practicas'
import { useDisponibilidad } from '@/pronunciacion/useEscucha'
import { useLogros } from '@/stickers/contextoLogros'
import { repasar, repasarCon, type ItemCuaderno } from './cuaderno'

type Props = {
  preferencias: Preferencias
  /** Los ejercicios elegidos para hoy (elegirEjercicios), en orden. */
  ejercicios: EjercicioDeUnidad[]
  /** Lo que le costó decir en "Practicá cómo suena": va primero, en voz alta. */
  paraDecir?: ItemCuaderno[]
  /** Lo que tocaba repasar hoy, tal como estaba al abrir. */
  pendientes: ItemCuaderno[]
  banco: Banco
  /** Cada ejercicio terminado devuelve los ítems del cuaderno que cambiaron. */
  onRepasado: (cambios: ItemCuaderno[]) => void
  onSalir: () => void
}

// Entrenamiento Rápido de "Mi cuaderno de repaso". Con reloj (si el adulto lo eligió), una barra
// dorada se va llenando; al terminar el tiempo se completa el ejercicio que está haciendo y listo.
// Nunca rojo ni puntaje: al final solo cuenta cuánto repasó.
export function PantallaCuaderno({ preferencias, ejercicios, paraDecir = [], pendientes, banco, onRepasado, onSalir }: Props) {
  const minutos = preferencias.relojRepaso
  const [n, setN] = useState(0)
  const [hechos, setHechos] = useState(0)
  const total = paraDecir.length + ejercicios.length
  const [terminado, setTerminado] = useState(total === 0)
  const [segundos, setSegundos] = useState(0)
  const repasados = useRef(new Set<string>())
  const voz = useVoz(preferencias)
  const { decir, reproducir } = voz
  const [disp] = useDisponibilidad(paraDecir.length > 0)
  const itemParaDecir: ItemCuaderno | undefined = paraDecir[n]
  const porDecir = itemParaDecir && practicaDelCuaderno(itemParaDecir.clave, itemParaDecir.ultimoEjercicio)
  // Qué está repasando: el tema del ejercicio, con su nombre en castellano.
  const ejercicioActual: EjercicioDeUnidad | undefined = ejercicios[n - paraDecir.length]
  const temaActual = banco.temas.find((t) => t.id === ejercicioActual?.tema)
  const repasando = itemParaDecir ? 'Cómo suena' : temaActual && `${temaActual.titulo} (${temaActual.nombreEs})`
  const hoja = useRef<HTMLDivElement>(null)
  const seAcabo = minutos > 0 && segundos >= minutos * 60

  // El reloj solo corre mientras hay ejercicios.
  useEffect(() => {
    if (!minutos || terminado) return
    const reloj = setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => clearInterval(reloj)
  }, [minutos, terminado])

  const presentar = useEffectEvent(() => {
    const e = ejercicioActual
    if (terminado) reproducir(clipsDeFestejo(preferencias.idiomaKaty), { auto: true })
    else if (e) reproducir(clipsTurnados(CONSIGNA_KATY[e.tipo], preferencias.idiomaKaty), { auto: true })
  })
  useEffect(() => {
    presentar()
    hoja.current?.focus({ preventScroll: true })
    // Al pasar de ejercicio la pantalla se queda en la hoja; solo al abrir se ve desde arriba.
    if (n > 0) hoja.current?.scrollIntoView?.({ block: 'start' })
    else window.scrollTo?.({ top: 0 })
  }, [n, terminado])

  function alTerminar(resultado: ResultadoEjercicio) {
    const e = ejercicios[n - paraDecir.length]
    // Cada ítem se repasa una sola vez por entrenamiento, aunque otro ejercicio también lo entrene.
    const cambios = repasarCon(
      pendientes.filter((i) => !repasados.current.has(i.id)),
      e,
      resultado,
    )
    for (const c of cambios) repasados.current.add(c.id)
    onRepasado(cambios)
    pasar()
  }

  const logros = useLogros()
  function pasar() {
    setHechos(hechos + 1)
    if (seAcabo || n === total - 1) {
      setTerminado(true)
      logros.lograr('cuaderno-al-dia')
    } else setN(n + 1)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-4 md:px-8 md:py-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Katy emocion="estudiosa" tamano={56} decorativa className="shrink-0" />
          <h1 className="text-xl md:text-2xl">Mi cuaderno de repaso</h1>
        </div>
        <Button variant="ghost" size="sm" onClick={onSalir}>
          <Home aria-hidden="true" />
          Volver al inicio
        </Button>
      </header>

      {minutos > 0 && !terminado && (
        <div className="mt-3">
          <div
            role="progressbar"
            aria-label="Tiempo del entrenamiento"
            aria-valuemin={0}
            aria-valuemax={minutos * 60}
            aria-valuenow={Math.min(segundos, minutos * 60)}
            aria-valuetext={seAcabo ? 'Se terminó el tiempo' : `Quedan ${Math.ceil((minutos * 60 - segundos) / 60)} minutos`}
            className="h-4 overflow-hidden rounded-full border-2 border-oro-luz/60 bg-noche/40"
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#ffe7a3,#ffbf3d)] transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
              style={{ width: `${Math.min(100, (segundos / (minutos * 60)) * 100)}%` }}
            />
          </div>
          {seAcabo && <p className="mt-1 text-sm text-oro-luz">¡Se terminó el tiempo! Terminá este y listo.</p>}
        </div>
      )}

      <div ref={hoja} tabIndex={-1} className="mt-4 scroll-mt-2 overflow-hidden rounded-[1.75rem] marco-dorado p-4 outline-none md:p-8">
        {!terminado && repasando && (
          <p className="mb-4 w-fit rounded-2xl border-2 border-linea bg-superficie px-4 py-2">
            Estás repasando: <strong className="font-titulo">{repasando}</strong>
          </p>
        )}
        {terminado ? (
          <section aria-labelledby="fin-repaso" className="flex flex-col items-center gap-4 py-6 text-center">
            <Katy emocion="celebrando" tamano={140} />
            <h2 id="fin-repaso" className="text-3xl">
              {hechos === 0 ? 'Hoy no hay nada para repasar' : '¡Listo por hoy!'}
            </h2>
            {hechos > 0 && (
              <p className="text-lg">
                Repasaste {hechos} {paraDecir.length > 0 ? (hechos === 1 ? 'cosa' : 'cosas') : hechos === 1 ? 'ejercicio' : 'ejercicios'}. Lo que te
                salió bien vuelve en unos días; lo demás, mañana.
              </p>
            )}
            <Button size="lg" onClick={onSalir}>
              <Home aria-hidden="true" />
              Volver al inicio
            </Button>
          </section>
        ) : itemParaDecir && porDecir ? (
          <section aria-labelledby="deci-esto" className="flex flex-col gap-4">
            <h2 id="deci-esto" className="text-2xl">
              {porDecir.practica.tipo === 'trabalenguas'
                ? 'Decí este trabalenguas'
                : porDecir.frase.includes(' ')
                  ? 'Decí esta frase'
                  : 'Decí esta palabra'}
            </h2>
            <DecirFrase
              key={n}
              {...porDecir}
              voz={voz}
              reconoce={disp === 'lista'}
              contador={`${n + 1} de ${total}`}
              onResultado={(costo) => {
                onRepasado([repasar(itemParaDecir, !costo, itemParaDecir.ultimoEjercicio)])
                pasar()
              }}
            />
          </section>
        ) : (
          <ContextoBanco.Provider value={banco}>
            <TarjetaEjercicio
              key={n}
              ejercicio={ejercicios[n - paraDecir.length]}
              conAyuda
              numero={n + 1}
              total={total}
              decir={decir}
              reproducir={reproducir}
              idiomaKaty={preferencias.idiomaKaty}
              onTerminado={alTerminar}
            />
          </ContextoBanco.Provider>
        )}
      </div>
    </main>
  )
}
