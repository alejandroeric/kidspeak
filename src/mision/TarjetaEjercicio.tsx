import { Lightbulb, Volume2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Katy } from '@/components/katy/Katy'
import type { Emocion } from '@/components/katy/emociones'
import { Button } from '@/components/ui/button'
import { useVichu } from '@/components/vichu/useVichu'
import { Vichu } from '@/components/vichu/Vichu'
import type { EjercicioDeUnidad as Ejercicio } from '@/contenido'
import { useBanco } from './contextoBanco'
import { cn } from '@/lib/utils'
import { Completar } from './ejercicios/Completar'
import { EncontrarError } from './ejercicios/EncontrarError'
import { Ordenar } from './ejercicios/Ordenar'
import { BotonAudio } from './BotonAudio'
import type { Velocidad } from './useVoz'
import { oracionCompleta, type ResultadoEjercicio } from './mision'
import { ANIMOS, clipExplicacion, clipIngles, clipsDeKaty, FESTEJOS, turnar, type Clip, type IdiomaKaty } from '@/voz/catalogo'

const CONSIGNA: Record<Ejercicio['tipo'], string> = {
  completar: 'Completá la oración.',
  ordenar: 'Ordená la oración.',
  'encontrar-error': 'Encontrá el error.',
}

type Props = {
  ejercicio: Ejercicio
  /** Con ayuda: botón "¿No entendí?" y pista automática después de 2 intentos. */
  conAyuda: boolean
  numero: number
  total: number
  decir: (texto: string, velocidad?: Velocidad, alTerminar?: () => void) => void
  reproducir: (clips: Clip[], opciones?: { auto?: boolean; alTerminar?: () => void }) => void
  idiomaKaty: IdiomaKaty
  /** `intentos`: cuántas veces probó en total (para el registro). */
  onTerminado: (resultado: ResultadoEjercicio, intentos: number) => void
}

// Un ejercicio con todo lo que lo rodea: consigna, Katy, pista, aviso y "Siguiente".
// Equivocarse nunca se marca en rojo: Katy piensa y aparece la pista amarilla.
export function TarjetaEjercicio({ ejercicio, conAyuda, numero, total, decir, reproducir, idiomaKaty, onTerminado }: Props) {
  const [intentos, setIntentos] = useState(0)
  const [vichuHabla, avisarVichu] = useVichu()
  const [errores, setErrores] = useState(0)
  const [resuelto, setResuelto] = useState(false)
  const [pistaVisible, setPistaVisible] = useState(false)
  const [pistasUsadas, setPistasUsadas] = useState(0)
  const [ayudas, setAyudas] = useState(0)
  const [emocion, setEmocion] = useState<Emocion>('contenta')

  const estrategias = useBanco().estrategias.filter((e) => e.tema === ejercicio.tema)
  const estrategia = ayudas > 0 ? estrategias[(ayudas - 1) % estrategias.length] : undefined

  function mostrarPista() {
    if (!pistaVisible) setPistasUsadas((n) => n + 1)
    setPistaVisible(true)
  }

  function onIntento(correcto: boolean) {
    setIntentos((n) => n + 1)
    if (correcto) {
      setResuelto(true)
      setEmocion('celebrando')
      // Katy festeja (a la primera, o con una frase que va cambiando) y después suena la oración.
      const festejo = errores === 0 ? 'bien-primera' : turnar(FESTEJOS, numero + errores)
      reproducir([...clipsDeKaty(festejo, idiomaKaty), clipIngles(oracionCompleta(ejercicio))], { auto: true })
      return
    }
    const nuevos = errores + 1
    setErrores(nuevos)
    setEmocion('pensando')
    if (conAyuda && nuevos >= 2) mostrarPista()
    reproducir(clipsDeKaty(fraseDeAnimo(nuevos), idiomaKaty), { auto: true })
  }

  /** Qué dice Katy después de cada error: nunca reta, y avisa cuando aparece la pista. */
  function fraseDeAnimo(nuevos: number): string {
    if (nuevos === 1) return conAyuda ? 'casi' : 'casi-sola'
    if (conAyuda && nuevos === 2) return 'ayuda-pista'
    return turnar(ANIMOS, nuevos)
  }

  function noEntendi() {
    setAyudas((n) => n + 1)
    setEmocion('confundida')
    mostrarPista()
    reproducir(clipsDeKaty(ayudas === 0 ? 'ayuda-pista' : 'otra-forma', idiomaKaty))
  }

  const terminar = (resueltoFinal: boolean) =>
    onTerminado({ aciertoPrimerIntento: resueltoFinal && errores === 0, pistasUsadas, resuelto: resueltoFinal }, Math.max(1, intentos))

  let aviso = ''
  if (resuelto) aviso = errores === 0 ? '¡Bien! Te salió a la primera.' : '¡Bien! Lo lograste.'
  else if (errores > 0) aviso = conAyuda ? 'Casi. Probá otra vez.' : 'Casi. Probá otra vez o pasá al siguiente.'

  return (
    <section aria-labelledby="consigna" className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <motion.div key={emocion} initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Katy emocion={emocion} tamano={88} decorativa />
        </motion.div>
        <div>
          <p className="text-sm text-tinta-suave">
            Ejercicio {numero} de {total}
          </p>
          <h2 id="consigna" className="text-2xl md:text-3xl">
            {CONSIGNA[ejercicio.tipo]}
          </h2>
        </div>
      </div>

      <div className={cn('rounded-2xl border-[3px] bg-superficie p-4 md:p-6', resuelto ? 'border-turquesa' : 'border-linea')}>
        {ejercicio.tipo === 'completar' && <Completar ejercicio={ejercicio} resuelto={resuelto} onIntento={onIntento} />}
        {ejercicio.tipo === 'ordenar' && <Ordenar ejercicio={ejercicio} resuelto={resuelto} onIntento={onIntento} />}
        {ejercicio.tipo === 'encontrar-error' && <EncontrarError ejercicio={ejercicio} resuelto={resuelto} onIntento={onIntento} />}
      </div>

      <div role="status" aria-live="polite" className="min-h-7 font-titulo text-xl">
        {aviso}
      </div>

      {pistaVisible && !resuelto && (
        <motion.aside
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-2 rounded-2xl border-2 border-amarillo-borde bg-amarillo-claro p-4"
        >
          <div className="flex items-start gap-2">
            <Lightbulb aria-hidden="true" className="mt-1.5 size-5 shrink-0" />
            <p className="flex-1">
              <strong>Pista:</strong> {ejercicio.pista}
            </p>
            <BotonAudio
              size="icon-sm"
              aria-label="Escuchar la pista"
              onEscuchar={(alTerminar) => reproducir([clipExplicacion(`pista-${ejercicio.id}`, ejercicio.pista)], { alTerminar })}
            >
              <Volume2 aria-hidden="true" />
            </BotonAudio>
          </div>
          {estrategia && <p>{estrategia.texto}</p>}
          {estrategia?.ejemplo && (
            <p lang="en" className="font-titulo text-lg">
              {estrategia.ejemplo.en}{' '}
              <span lang="es" className="font-texto text-base text-tinta-suave">
                ({estrategia.ejemplo.es})
              </span>
            </p>
          )}
        </motion.aside>
      )}

      {resuelto && (
        <div className="flex flex-col gap-3 rounded-2xl bg-turquesa-claro p-4">
          <p lang="en" className="font-titulo text-xl">
            {oracionCompleta(ejercicio)}
          </p>
          <p className="text-tinta-suave">{ejercicio.traduccion}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {resuelto ? (
          <>
            <Button onClick={() => terminar(true)}>Siguiente</Button>
            <span className="flex items-center gap-2">
              <BotonAudio onEscuchar={(fin) => decir(oracionCompleta(ejercicio), undefined, fin)} onSonando={avisarVichu}>
                <Volume2 aria-hidden="true" />
                Escuchar la oración
              </BotonAudio>
              <Vichu hablando={vichuHabla} tamano={52} />
            </span>
          </>
        ) : (
          <>
            {conAyuda && (
              <Button variant="outline" onClick={noEntendi}>
                <Lightbulb aria-hidden="true" />
                ¿No entendí?
              </Button>
            )}
            {!conAyuda && errores > 0 && (
              <Button variant="outline" onClick={() => terminar(false)}>
                Pasar al siguiente
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
