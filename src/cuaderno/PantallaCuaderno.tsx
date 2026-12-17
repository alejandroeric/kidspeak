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
import { clipsDeKaty, CONSIGNA_KATY, FESTEJOS, turnar } from '@/voz/catalogo'
import { repasarCon, type ItemCuaderno } from './cuaderno'

type Props = {
  preferencias: Preferencias
  /** Los ejercicios elegidos para hoy (elegirEjercicios), en orden. */
  ejercicios: EjercicioDeUnidad[]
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
export function PantallaCuaderno({ preferencias, ejercicios, pendientes, banco, onRepasado, onSalir }: Props) {
  const minutos = preferencias.relojRepaso
  const [n, setN] = useState(0)
  const [hechos, setHechos] = useState(0)
  const [terminado, setTerminado] = useState(ejercicios.length === 0)
  const [segundos, setSegundos] = useState(0)
  const repasados = useRef(new Set<string>())
  const { decir, reproducir } = useVoz(preferencias)
  const hoja = useRef<HTMLDivElement>(null)
  const seAcabo = minutos > 0 && segundos >= minutos * 60

  // El reloj solo corre mientras hay ejercicios.
  useEffect(() => {
    if (!minutos || terminado) return
    const reloj = setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => clearInterval(reloj)
  }, [minutos, terminado])

  const presentar = useEffectEvent(() => {
    const e = ejercicios[n]
    if (terminado) reproducir(clipsDeKaty(turnar(FESTEJOS, hechos), preferencias.idiomaKaty), { auto: true })
    else if (e) reproducir(clipsDeKaty(CONSIGNA_KATY[e.tipo], preferencias.idiomaKaty), { auto: true })
  })
  useEffect(() => {
    presentar()
    hoja.current?.focus({ preventScroll: true })
    window.scrollTo?.({ top: 0 })
  }, [n, terminado])

  function alTerminar(resultado: ResultadoEjercicio) {
    const e = ejercicios[n]
    // Cada ítem se repasa una sola vez por entrenamiento, aunque otro ejercicio también lo entrene.
    const cambios = repasarCon(
      pendientes.filter((i) => !repasados.current.has(i.id)),
      e,
      resultado,
    )
    for (const c of cambios) repasados.current.add(c.id)
    onRepasado(cambios)
    setHechos(hechos + 1)
    if (seAcabo || n === ejercicios.length - 1) setTerminado(true)
    else setN(n + 1)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-4 md:px-8 md:py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl md:text-2xl">Mi cuaderno de repaso</h1>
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

      <div
        ref={hoja}
        tabIndex={-1}
        className="mt-4 overflow-hidden rounded-[1.75rem] border-[3px] border-oro-luz/70 bg-papel p-4 shadow-[0_0_48px_rgb(255_236_170/0.3),0_24px_50px_rgb(10_40_30/0.35)] outline-none md:p-8"
      >
        {terminado ? (
          <section aria-labelledby="fin-repaso" className="flex flex-col items-center gap-4 py-6 text-center">
            <Katy emocion="celebrando" tamano={140} />
            <h2 id="fin-repaso" className="text-3xl">
              {hechos === 0 ? 'Hoy no hay nada para repasar' : '¡Listo por hoy!'}
            </h2>
            {hechos > 0 && (
              <p className="text-lg">
                Repasaste {hechos} {hechos === 1 ? 'ejercicio' : 'ejercicios'}. Lo que te salió bien vuelve en unos días; lo demás, mañana.
              </p>
            )}
            <Button size="lg" onClick={onSalir}>
              <Home aria-hidden="true" />
              Volver al inicio
            </Button>
          </section>
        ) : (
          <ContextoBanco.Provider value={banco}>
            <TarjetaEjercicio
              key={n}
              ejercicio={ejercicios[n]}
              conAyuda
              numero={n + 1}
              total={ejercicios.length}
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
