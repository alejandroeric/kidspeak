import { Frown, Lightbulb, Meh, MessageCircleQuestion, Smile, Volume2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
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
import { TextoConIngles } from './TextoConIngles'
import type { Velocidad } from './useVoz'
import { opcionesDeCompletar, oracionCompleta, temaAnteriorPreparado, temaPorId, type ResultadoEjercicio } from './mision'
import type { ErrorAnotado } from '@/katy/ayudasQueSirven'
import { useKaty } from '@/katy/contextoKaty'
import { useLogros } from '@/stickers/contextoLogros'
import {
  ayudaDe,
  CLIP_DE_ESCALON,
  clasificarError,
  escalonesDisponibles,
  escalonParaError,
  PARTES_DUDA,
  siguienteEscalon,
  type Ayuda,
  type Escalon,
  type PedidoAyuda,
  type TipoError,
} from '@/katy/escalera'
import { clipsExplicacion } from '@/voz/idiomas'
import { clipIngles, clipsALaPrimera, clipsDeAnimo, clipsDeFestejo, clipsTurnados, type Clip, type IdiomaKaty } from '@/voz/catalogo'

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

/** Si se queda quieta este tiempo, Katy le ofrece ayuda sola. */
export const ESPERA_PARA_OFRECER_MS = 45_000

// Un ejercicio con todo lo que lo rodea: consigna, Katy, pista, aviso y "Siguiente".
// Equivocarse nunca se marca en rojo: Katy piensa y aparece la pista amarilla.
export function TarjetaEjercicio({ ejercicio, conAyuda, numero, total, decir, reproducir, idiomaKaty, onTerminado }: Props) {
  const [intentos, setIntentos] = useState(0)
  const [vichuHabla, avisarVichu] = useVichu()
  const [errores, setErrores] = useState(0)
  const [resuelto, setResuelto] = useState(false)
  /** Pasó sin resolverlo: ve cómo iba la oración antes de seguir. */
  const [mostrada, setMostrada] = useState(false)
  const [pistaVisible, setPistaVisible] = useState(false)
  const [ejemploVisible, setEjemploVisible] = useState(false)
  const [pistasUsadas, setPistasUsadas] = useState(0)
  const [emocion, setEmocion] = useState<Emocion>('contenta')
  // Katy adaptativa: el panel "¿Qué parte no entendiste?", las ayudas dadas y qué tipo de error fue.
  const [panelAbierto, setPanelAbierto] = useState(false)
  const [dados, setDados] = useState<Escalon[]>([])
  const [ayuda, setAyuda] = useState<Ayuda | null>(null)
  const [calificada, setCalificada] = useState(false)
  const [pensando, setPensando] = useState(false)
  const [sinMasAyudas, setSinMasAyudas] = useState(false)
  const [tipoError, setTipoError] = useState<TipoError>()
  const [actividad, setActividad] = useState(0)
  const textosDados = useRef<string[]>([])
  const anotada = useRef<Escalon | null>(null)
  const caja = useRef<HTMLDivElement>(null)
  const botonSiguiente = useRef<HTMLButtonElement>(null)

  // Teclado: al acertar, las opciones desaparecen y el foco va a "Siguiente". Al errar, el botón que
  // probó se desactiva: el foco pasa a lo que todavía se puede probar, en vez de perderse.
  useEffect(() => {
    if (resuelto || mostrada) botonSiguiente.current?.focus()
  }, [resuelto, mostrada])
  useEffect(() => {
    const activo = document.activeElement as HTMLButtonElement | null
    if (resuelto || intentos === 0 || (activo && activo !== document.body && !activo.disabled)) return
    caja.current?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled])')?.focus()
  }, [intentos, resuelto])

  const banco = useBanco()
  const katy = useKaty()
  const logros = useLogros()
  /** Tocó "¿No entendí?" en este ejercicio. */
  const pidioAyuda = useRef(false)
  const fuentes = { tema: banco.temas.find((t) => t.id === ejercicio.tema), estrategias: banco.estrategias, ejercicios: banco.ejercicios }
  const errorAnotado: ErrorAnotado = tipoError ?? 'general'

  function mostrarPista() {
    if (!pistaVisible) {
      setPistasUsadas((n) => n + 1)
      setDados((d) => [...d, 'pista'])
      textosDados.current.push(ejercicio.pista)
    }
    setPistaVisible(true)
  }

  /** Segundo escalón de la pista: un ejemplo parecido ya resuelto (las unidades viejas no lo traen). */
  function mostrarEjemplo() {
    const ejemplo = ejercicio.pistaEjemplo
    if (!ejemplo || ejemploVisible) return
    setPistasUsadas((n) => n + 1)
    textosDados.current.push(`${ejemplo.en} (${ejemplo.es}) ${ejemplo.nota}`)
    setEjemploVisible(true)
  }

  /** Anota que esta ayuda le sirvió (una sola vez por ayuda). Las de la IA no se anotan: no se repiten. */
  function anotarSirvio(a: Ayuda | null) {
    if (!a || a.escalon === 'ia' || anotada.current === a.escalon) return
    anotada.current = a.escalon
    katy.anotarQueSirvio(ejercicio.tema, errorAnotado, a.escalon)
  }

  function mostrarAyuda(a: Ayuda, clip: string) {
    setAyuda(a)
    setCalificada(false)
    setPistasUsadas((n) => n + 1)
    textosDados.current.push(a.texto)
    setEmocion('contenta')
    reproducir(clipsTurnados(clip, idiomaKaty))
  }

  /** Sube un escalón (o el de su botón). Sin ayudas preparadas: una nueva de la IA; si tampoco, el tema previo. */
  async function darAyuda(pedido: PedidoAyuda) {
    setPanelAbierto(false)
    const preferido = katy.preferida(ejercicio.tema, errorAnotado) ?? escalonParaError(tipoError)
    const siguiente = siguienteEscalon(escalonesDisponibles(ejercicio, fuentes), dados, pedido, preferido)
    if (siguiente === 'pista') return mostrarPista()
    if (siguiente) {
      setDados((d) => [...d, siguiente])
      return mostrarAyuda(ayudaDe(siguiente, ejercicio, fuentes)!, CLIP_DE_ESCALON[siguiente])
    }
    if (sinMasAyudas) return
    setPensando(true)
    setEmocion('pensando')
    const nueva = await katy.pedirAyudaNueva(ejercicio, textosDados.current)
    setPensando(false)
    if (nueva) return mostrarAyuda(nueva, 'ayuda-nueva')
    setSinMasAyudas(true)
    setAyuda(null)
    reproducir(clipsTurnados('tema-previo', idiomaKaty))
  }

  function calificar(como: 'si' | 'mas-o-menos' | 'no') {
    setCalificada(true)
    if (como === 'si') {
      anotarSirvio(ayuda)
      setEmocion('celebrando')
    }
    if (como === 'no') void darAyuda({})
  }

  // Si se queda quieta, Katy le ofrece ayuda sola (una vez por cada rato sin tocar nada).
  const sinOfrecer = !conAyuda || resuelto || panelAbierto || pensando
  const ofrecer = useEffectEvent(() => {
    setPanelAbierto(true)
    setEmocion('contenta')
    reproducir(clipsTurnados('te-ayudo', idiomaKaty))
  })
  useEffect(() => {
    if (sinOfrecer) return
    const espera = setTimeout(ofrecer, ESPERA_PARA_OFRECER_MS)
    return () => clearTimeout(espera)
  }, [sinOfrecer, actividad])

  function onIntento(correcto: boolean, respuesta?: string) {
    setIntentos((n) => n + 1)
    if (correcto) {
      anotarSirvio(ayuda) // acertó después de una ayuda: le sirvió
      setPanelAbierto(false)
      setResuelto(true)
      setEmocion('celebrando')
      // Katy festeja (a la primera, o con una frase que va cambiando) y después suena la oración.
      const festejo = errores === 0 ? clipsALaPrimera(idiomaKaty) : clipsDeFestejo(idiomaKaty)
      reproducir([...festejo, clipIngles(oracionCompleta(ejercicio))], { auto: true })
      return
    }
    const nuevos = errores + 1
    setErrores(nuevos)
    setTipoError(clasificarError(ejercicio, respuesta) ?? tipoError)
    setEmocion('animando')
    // Primer error: la pista (adónde mirar). Segundo: el ejemplo parecido, y Katy ofrece más ayuda.
    if (conAyuda) mostrarPista()
    if (conAyuda && nuevos >= 2) {
      mostrarEjemplo()
      setPanelAbierto(true)
    }
    reproducir(fraseDeAnimo(nuevos), { auto: true })
  }

  /** Qué dice Katy después de cada error: nunca reta, y avisa cuando aparece la pista. */
  function fraseDeAnimo(nuevos: number): Clip[] {
    if (!conAyuda) return nuevos === 1 ? clipsTurnados('casi-sola', idiomaKaty) : clipsDeAnimo(idiomaKaty)
    if (nuevos === 1) return [...clipsTurnados('casi', idiomaKaty), ...clipsTurnados('ayuda-pista', idiomaKaty)]
    if (nuevos === 2) return clipsTurnados('ayuda-pista', idiomaKaty)
    return clipsDeAnimo(idiomaKaty)
  }

  /** La primera vez deja la pista; siempre abre "¿Qué parte no entendiste?". */
  function noEntendi() {
    pidioAyuda.current = true
    setEmocion('confundida')
    setPanelAbierto(true)
    if (!pistaVisible) {
      mostrarPista()
      reproducir(clipsTurnados('ayuda-pista', idiomaKaty))
    } else reproducir(clipsTurnados('que-parte', idiomaKaty))
  }

  /** "Pasar al siguiente": primero ve la respuesta, así no se va sin saber cómo era. */
  function mostrarRespuesta() {
    setMostrada(true)
    setEmocion('contenta')
    reproducir([clipIngles(oracionCompleta(ejercicio))], { auto: true })
  }

  // El sticker de preguntar se festeja al terminar el ejercicio, no en medio de la ayuda.
  const terminar = (resueltoFinal: boolean) => {
    logros.practicar()
    if (pidioAyuda.current) logros.lograr('pregunto')
    onTerminado({ aciertoPrimerIntento: resueltoFinal && errores === 0, pistasUsadas, resuelto: resueltoFinal }, Math.max(1, intentos))
  }

  let aviso = ''
  if (mostrada) aviso = 'Mirá, va así:'
  else if (resuelto) aviso = errores === 0 ? '¡Bien! Te salió a la primera.' : '¡Bien! Lo lograste.'
  else if (errores > 0) aviso = conAyuda ? 'Casi. Probá otra vez.' : 'Casi. Probá otra vez o pasá al siguiente.'

  return (
    <section
      aria-labelledby="consigna"
      className="flex flex-col gap-6"
      onPointerDown={() => setActividad((n) => n + 1)}
      onKeyDown={() => setActividad((n) => n + 1)}
    >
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

      <div
        ref={caja}
        hidden={mostrada}
        className={cn('rounded-2xl border-[3px] bg-superficie p-4 md:p-6', resuelto ? 'border-turquesa' : 'border-linea')}
      >
        {ejercicio.tipo === 'completar' && (
          <Completar
            ejercicio={{ ...ejercicio, opciones: opcionesDeCompletar(ejercicio, banco.ejercicios) }}
            resuelto={resuelto}
            onIntento={onIntento}
          />
        )}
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
              <span className="font-titulo">Pista:</span> <TextoConIngles texto={ejercicio.pista} tema={fuentes.tema} />
            </p>
            <BotonAudio
              size="icon-sm"
              aria-label="Escuchar la pista"
              onEscuchar={(alTerminar) => reproducir(clipsExplicacion(`pista-${ejercicio.id}`, ejercicio.pista, fuentes.tema), { alTerminar })}
            >
              <Volume2 aria-hidden="true" />
            </BotonAudio>
          </div>
          {ejemploVisible && ejercicio.pistaEjemplo && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-2 border-t-2 border-amarillo-borde/50 pt-3"
            >
              <div className="flex flex-1 flex-col gap-1">
                <p className="font-titulo">Mirá este parecido:</p>
                <p lang="en" className="font-titulo text-xl">
                  {ejercicio.pistaEjemplo.en}{' '}
                  <span lang="es" className="font-texto text-base text-tinta-suave">
                    ({ejercicio.pistaEjemplo.es})
                  </span>
                </p>
                <p>
                  <TextoConIngles texto={ejercicio.pistaEjemplo.nota} tema={fuentes.tema} />
                </p>
              </div>
              <BotonAudio
                size="icon-sm"
                aria-label="Escuchar el ejemplo"
                onEscuchar={(alTerminar) =>
                  reproducir(
                    [
                      clipIngles(ejercicio.pistaEjemplo!.en),
                      ...clipsExplicacion(`pista-ejemplo-${ejercicio.id}`, ejercicio.pistaEjemplo!.nota, fuentes.tema),
                    ],
                    { alTerminar },
                  )
                }
              >
                <Volume2 aria-hidden="true" />
              </BotonAudio>
            </motion.div>
          )}
        </motion.aside>
      )}

      {ayuda && !resuelto && (
        <motion.aside
          key={ayuda.texto}
          aria-label="Ayuda de Katy"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-3 rounded-2xl border-2 border-turquesa bg-superficie p-4"
        >
          <div className="flex items-start gap-2">
            <p className="flex-1">{ayuda.texto}</p>
            <BotonAudio
              size="icon-sm"
              aria-label="Escuchar la ayuda"
              onEscuchar={(alTerminar) =>
                reproducir(
                  [
                    ...clipsExplicacion(`ayuda-${ayuda.escalon}-${ejercicio.id}`, ayuda.texto, fuentes.tema),
                    ...(ayuda.ejemplo ? [clipIngles(ayuda.ejemplo.en)] : []),
                  ],
                  {
                    alTerminar,
                  },
                )
              }
            >
              <Volume2 aria-hidden="true" />
            </BotonAudio>
          </div>
          {ayuda.ejemplo && (
            <p lang="en" className="font-titulo text-lg">
              {ayuda.ejemplo.en}{' '}
              <span lang="es" className="font-texto text-base text-tinta-suave">
                ({ayuda.ejemplo.es})
              </span>
            </p>
          )}
          {!calificada && (
            <div role="group" aria-label="¿Te sirvió?" className="flex flex-wrap items-center gap-2">
              <span className="font-titulo">¿Te sirvió?</span>
              {(
                [
                  ['si', 'Sí, me sirvió', Smile],
                  ['mas-o-menos', 'Más o menos', Meh],
                  ['no', 'No me sirvió', Frown],
                ] as const
              ).map(([como, texto, Carita]) => (
                <Button key={como} variant="ghost" size="icon" aria-label={texto} title={texto} onClick={() => calificar(como)}>
                  <Carita aria-hidden="true" className="size-7" />
                </Button>
              ))}
            </div>
          )}
        </motion.aside>
      )}

      {pensando && <p className="text-lg">Katy está pensando otra forma de explicártelo…</p>}

      {sinMasAyudas && !resuelto && <TemaPrevio tema={ejercicio.tema} />}

      {panelAbierto && !resuelto && (
        <motion.div
          role="group"
          aria-labelledby="que-parte"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-3 rounded-2xl border-2 border-linea bg-superficie p-4"
        >
          <p id="que-parte" className="flex items-center gap-2 font-titulo text-xl">
            <MessageCircleQuestion aria-hidden="true" className="size-6" />
            ¿Qué parte no entendiste?
          </p>
          <div className="flex flex-wrap gap-2">
            {PARTES_DUDA.map((p) => (
              <Button key={p.id} variant="outline" onClick={() => void darAyuda({ parte: p.id })}>
                {p.texto}
              </Button>
            ))}
          </div>
          <Button variant="secondary" className="self-start" onClick={() => void darAyuda({})}>
            Explicámelo de otra forma
          </Button>
        </motion.div>
      )}

      {(resuelto || mostrada) && (
        <div className="flex flex-col gap-3 rounded-2xl bg-turquesa-claro p-4">
          <p lang="en" className="font-titulo text-xl">
            {oracionCompleta(ejercicio)}
          </p>
          <p className="text-tinta-suave">{ejercicio.traduccion}</p>
          {mostrada && <p>Queda en tu cuaderno de repaso: mañana la practicás otra vez.</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {resuelto || mostrada ? (
          <>
            <Button ref={botonSiguiente} onClick={() => terminar(resuelto)}>
              Siguiente
            </Button>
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
              <Button variant="outline" onClick={mostrarRespuesta}>
                Pasar al siguiente
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** Cuando ya no quedan ayudas: Katy sugiere repasar el tema en que se apoya este. */
function TemaPrevio({ tema }: { tema: string }) {
  const previo = temaAnteriorPreparado(tema)
  return (
    <p className="rounded-2xl bg-amarillo-claro p-4 text-lg">
      {previo ? (
        <>
          Esto se apoya en <span lang="en">{temaPorId(previo).titulo}</span>. Después lo repasamos juntas y vas a ver que sale.
        </>
      ) : (
        'Por hoy ya te di todas las ayudas que tengo. Probá con calma: vos podés.'
      )}
    </p>
  )
}
