import { LoaderCircle, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Hoja } from '@/components/ui/hoja'
import { ElegirNivel } from '@/components/ElegirNivel'
import { cn } from '@/lib/utils'
import { NOMBRE_NIVEL, type Nivel } from '@/perfil/perfil'
import type { RespuestaArmar, UnidadGuardada } from '@/unidades/servicio'
import { tituloDeUnidad } from '@/unidades/titulos'

const IMG = `${import.meta.env.BASE_URL}img/`

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })

/** Qué decir si no se pudo cambiar el nivel. En todos los casos el tema queda como estaba. */
function motivoSinCambio(r: Exclude<RespuestaArmar, { estado: 'lista' }>): string {
  if (r.estado === 'tope') return 'Por hoy ya se armaron muchas tareas. Probá de nuevo mañana; el tema quedó como estaba.'
  if (r.estado === 'sin-conexion') return 'No hay conexión. Probá de nuevo cuando vuelva internet; el tema quedó como estaba.'
  if (r.estado === 'tardo') return 'Tardó demasiado y se cortó. Probá de nuevo en un rato; el tema quedó como estaba.'
  if (r.estado === 'error' && r.motivo === 'sin-saldo') return 'La IA se quedó sin saldo. El tema quedó como estaba y no contó como carga del día.'
  if (r.estado === 'error') return 'La IA no pudo contestar. Probá de nuevo en un rato; el tema quedó como estaba.'
  return 'No se pudieron armar ejercicios buenos con ese nivel. El tema quedó como estaba.'
}

/** Una tarea armada antes de las pistas en dos escalones o de las tres dificultades: rehacerla con el mismo nivel se las agrega. */
const armadaAntes = (u: UnidadGuardada) => !!u.unidad?.ejercicios.some((e) => !e.pistaEjemplo || !e.dificultad)

type Props = {
  unidades: readonly UnidadGuardada[] | null
  onBorrar: (id: string) => Promise<boolean>
  onCambiarNivel: (id: string, nivel: Nivel) => Promise<RespuestaArmar>
}

// Modo adulto: lo que cargó la alumna, con el texto que se leyó de la tarea (ya sin nombres).
// Se puede borrar un tema o cambiarle el nivel: la IA vuelve a armar los ejercicios y reemplazan a los anteriores.
// Con el mismo nivel solo se rehacen las que se armaron antes de esos cambios: en las demás saldría lo mismo.
export function TemasCargados({ unidades, onBorrar, onCambiarNivel }: Props) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [modificando, setModificando] = useState<{ id: string; nivel: Nivel } | null>(null)
  const [armando, setArmando] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ id: string; texto: string; ok: boolean } | null>(null)
  const [error, setError] = useState('')

  async function borrar(id: string) {
    setError('')
    const ok = await onBorrar(id)
    setConfirmando(null)
    if (!ok) setError('No se pudo borrar. Revisá la conexión y probá de nuevo.')
  }

  async function cambiarNivel(id: string, nivel: Nivel, mismoNivel: boolean) {
    setArmando(id)
    setAviso(null)
    const r = await onCambiarNivel(id, nivel)
    setArmando(null)
    if (r.estado === 'lista') {
      setModificando(null)
      const texto = mismoNivel
        ? 'Listo: los ejercicios son nuevos y van de más fáciles a más difíciles.'
        : `Listo: los ejercicios ahora son de nivel ${NOMBRE_NIVEL[nivel]}.`
      setAviso({ id, ok: true, texto: `${texto} La Misión vuelve a empezar.` })
    } else setAviso({ id, ok: false, texto: motivoSinCambio(r) })
  }

  return (
    <Hoja id="h-cargados" titulo="Temas cargados" dibujo={<img src={`${IMG}amigos/vichu.webp`} alt="" width={56} height={56} />}>
      {unidades === null ? (
        <p className="text-tinta-suave">Sin conexión: la lista aparece cuando vuelva internet.</p>
      ) : unidades.length === 0 ? (
        <p className="text-tinta-suave">Todavía no cargó ninguna tarea.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {unidades.map((u) => {
            const titulo = tituloDeUnidad(u)
            const edicion = modificando?.id === u.id ? modificando : null
            const ocupado = armando === u.id
            const mismoNivel = edicion?.nivel === u.nivel
            const rehacer = mismoNivel && armadaAntes(u)
            return (
              <li key={u.id} className="rounded-2xl border-2 border-linea bg-superficie p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-titulo text-lg">
                      <span lang="en">{titulo}</span> <span className="text-tinta-suave">· {NOMBRE_NIVEL[u.nivel]}</span>
                    </p>
                    <p className="text-sm text-tinta-suave">
                      {fecha(u.creadoEn)} · {u.origen === 'generado' ? 'Armado por la IA y controlado por la app' : 'Tema preparado de la app'}
                    </p>
                  </div>
                  {confirmando === u.id ? (
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirmar">
                      <span className="text-sm">¿Borrarlo?</span>
                      <Button size="sm" onClick={() => void borrar(u.id)}>
                        Sí, borrar
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setConfirmando(null)}>
                        No
                      </Button>
                    </div>
                  ) : (
                    !edicion && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAviso(null)
                            setModificando({ id: u.id, nivel: u.nivel })
                          }}
                          aria-label={`Modificar ${titulo} del ${fecha(u.creadoEn)}`}
                        >
                          <Pencil aria-hidden />
                          Modificar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmando(u.id)}
                          aria-label={`Borrar ${titulo} del ${fecha(u.creadoEn)}`}
                        >
                          <Trash2 aria-hidden />
                          Borrar
                        </Button>
                      </div>
                    )
                  )}
                </div>

                {edicion && (
                  <fieldset className="mt-4 rounded-xl bg-papel p-3" disabled={ocupado}>
                    <legend className="sr-only">Nivel de los ejercicios de {titulo}</legend>
                    <p className="mb-2 font-titulo text-bosque" aria-hidden>
                      Nivel de los ejercicios
                    </p>
                    <ElegirNivel nombre={`nivel-${u.id}`} valor={edicion.nivel} onCambiar={(n) => n && setModificando({ id: u.id, nivel: n })} />
                    {rehacer && (
                      <p className="mt-3">
                        Esta tarea es de antes de las últimas mejoras. Si rehacés los ejercicios, van de más fáciles a más difíciles y con pistas más
                        claras.
                      </p>
                    )}
                    <p className="mt-3 text-sm text-tinta-suave">
                      La IA vuelve a armar los ejercicios y reemplazan a los de ahora. Tarda cerca de un minuto y cuenta como una carga del día.
                      {u.origen === 'preparado' && ' Como los del tema preparado son fijos, quedan armados por la IA.'}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        disabled={ocupado || (mismoNivel && !rehacer)}
                        onClick={() => void cambiarNivel(u.id, edicion.nivel, mismoNivel)}
                      >
                        {ocupado && <LoaderCircle aria-hidden className="animate-spin" />}
                        {ocupado ? 'Armando los ejercicios…' : rehacer ? 'Rehacer los ejercicios' : 'Armar con este nivel'}
                      </Button>
                      <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setModificando(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </fieldset>
                )}

                {aviso?.id === u.id && (
                  <p
                    role={aviso.ok ? 'status' : 'alert'}
                    className={cn('mt-3 rounded-xl px-3 py-2', aviso.ok ? 'bg-turquesa-claro' : 'bg-amarillo-claro')}
                  >
                    {aviso.texto}
                  </p>
                )}

                {u.textoExtraido && (
                  <details className="mt-2">
                    <summary className="cursor-pointer font-titulo text-bosque">Ver lo que se leyó de la tarea</summary>
                    <p className="mt-2 whitespace-pre-wrap text-sm">{u.textoExtraido}</p>
                  </details>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-amarillo-claro px-3 py-2">
          {error}
        </p>
      )}
    </Hoja>
  )
}
